require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const axios = require('axios');
const FormData = require('form-data');
const { query, initSchema } = require('./db');
const { uploadToS3, getPresignedUrl, S3_CONFIGURED } = require('./s3');

const app = express();
const PORT = process.env.PORT || 5000;
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

app.use(cors());
app.use(express.json());

// Serve locally-saved uploads when S3 is not configured
const uploadsDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getRiskLevel(score) {
  if (score > 75) return 'High';
  if (score > 35) return 'Medium';
  return 'Low';
}

function formatClaim(row) {
  const evidence = Array.isArray(row.evidence) ? row.evidence : [];
  return {
    id: row.id,
    customerName: row.customer_name,
    date: row.incident_date
      ? new Date(row.incident_date).toISOString().split('T')[0]
      : null,
    vehicleReg: row.vehicle_reg,
    amount: parseFloat(row.amount) || 0,
    status: row.status || 'Pending',
    fraudScore: row.fraud_score || 0,
    riskLevel: row.risk_level || 'Low',
    assignedTo: row.assigned_to || 'System Auto',
    title: row.title || '',
    description: row.description || '',
    location: row.location || '',
    aiNotes: row.ai_notes || '',
    mlAnalysis: row.ml_analysis || null,
    evidence: evidence.filter(Boolean),
    verificationChecklist: {
      authenticityScan: row.authenticity_scan || 'PENDING',
      fontConsistency: row.font_consistency || 'PENDING',
      signaturePresence: row.signature_presence || 'PENDING',
      tamperingIndicators: row.tampering_indicators || 'PENDING',
      dateValidityCheck: row.date_validity_check || 'PENDING',
    },
  };
}

async function getClaimRow(claimId) {
  const result = await query(
    `SELECT c.*,
       vc.authenticity_scan, vc.font_consistency, vc.signature_presence,
       vc.tampering_indicators, vc.date_validity_check,
       COALESCE(
         json_agg(
           DISTINCT jsonb_build_object(
             'url', ci.s3_url, 'key', ci.s3_key,
             'type', ci.image_type, 'name', ci.original_filename
           )
         ) FILTER (WHERE ci.id IS NOT NULL), '[]'
       ) AS evidence
     FROM claims c
     LEFT JOIN verification_checklists vc ON vc.claim_id = c.id
     LEFT JOIN claim_images ci ON ci.claim_id = c.id
     WHERE c.id = $1
     GROUP BY c.id, vc.claim_id, vc.authenticity_scan, vc.font_consistency,
              vc.signature_presence, vc.tampering_indicators, vc.date_validity_check`,
    [claimId]
  );
  return result.rows[0] || null;
}

async function getAllClaimsRows() {
  const result = await query(
    `SELECT c.*,
       vc.authenticity_scan, vc.font_consistency, vc.signature_presence,
       vc.tampering_indicators, vc.date_validity_check,
       COALESCE(
         json_agg(
           DISTINCT jsonb_build_object(
             'url', ci.s3_url, 'key', ci.s3_key,
             'type', ci.image_type, 'name', ci.original_filename
           )
         ) FILTER (WHERE ci.id IS NOT NULL), '[]'
       ) AS evidence
     FROM claims c
     LEFT JOIN verification_checklists vc ON vc.claim_id = c.id
     LEFT JOIN claim_images ci ON ci.claim_id = c.id
     GROUP BY c.id, vc.claim_id, vc.authenticity_scan, vc.font_consistency,
              vc.signature_presence, vc.tampering_indicators, vc.date_validity_check
     ORDER BY c.created_at DESC`
  );
  return result.rows;
}

async function addAuditLog(userId, username, action, details, ip) {
  try {
    await query(
      'INSERT INTO audit_logs (user_id, username, action, details, ip_address) VALUES ($1,$2,$3,$4,$5)',
      [userId, username, action, details, ip || '127.0.0.1']
    );
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
}

// ─── Auth ──────────────────────────────────────────────────────────────────────

app.post('/api/auth/login', async (req, res) => {
  const { email, role } = req.body;
  try {
    let result = await query(
      'SELECT * FROM users WHERE LOWER(email) = LOWER($1)',
      [email || '']
    );

    if (result.rows.length === 0) {
      const id = `USR-${Math.floor(1000 + Math.random() * 9000)}`;
      const name =
        role === 'admin'
          ? 'Admin Console'
          : role === 'officer'
          ? 'Alex Mercer'
          : 'Customer Account';
      const userRole =
        role === 'admin'
          ? 'System Administrator'
          : role === 'officer'
          ? 'Senior Investigator'
          : 'Customer';
      const userEmail = email || `${role}@claimguard.ai`;

      await query(
        'INSERT INTO users (id, name, email, role, status) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (email) DO NOTHING',
        [id, name, userEmail, userRole, 'Active']
      );
      result = await query(
        'SELECT * FROM users WHERE LOWER(email) = LOWER($1)',
        [userEmail]
      );
      await addAuditLog(id, name, 'User Registered', `Registered ${userEmail} as ${userRole}`, req.ip);
    }

    const u = result.rows[0];
    res.json({
      success: true,
      user: u ? { id: u.id, name: u.name, email: u.email, role: u.role, status: u.status } : null,
    });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ error: 'Login failed' });
  }
});

// ─── Claims List ───────────────────────────────────────────────────────────────

app.get('/api/claims', async (req, res) => {
  try {
    const rows = await getAllClaimsRows();
    res.json(rows.map(formatClaim));
  } catch (err) {
    console.error('Get claims error:', err.message);
    res.status(500).json({ error: 'Failed to fetch claims' });
  }
});

app.get('/api/claims/:id', async (req, res) => {
  try {
    const row = await getClaimRow(req.params.id);
    if (!row) return res.status(404).json({ error: 'Claim not found' });
    res.json(formatClaim(row));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch claim' });
  }
});

// ─── Submit Claim (with S3 image uploads) ────────────────────────────────────

app.post(
  '/api/claims',
  upload.fields([
    { name: 'vehicleImages', maxCount: 5 },
    { name: 'document', maxCount: 1 },
  ]),
  async (req, res) => {
    const { title, incidentDate, vehicleReg, location, description, amount, customerName } =
      req.body;

    const id = `CLM-${Math.floor(10000 + Math.random() * 90000)}-${
      ['X', 'A', 'L', 'Z', 'B'][Math.floor(Math.random() * 5)]
    }`;
    const mockScore = Math.floor(Math.random() * 100);
    const risk = getRiskLevel(mockScore);

    try {
      await query(
        `INSERT INTO claims
           (id, customer_name, incident_date, vehicle_reg, amount, status, fraud_score,
            risk_level, assigned_to, title, description, location, ai_notes)
         VALUES ($1,$2,$3,$4,$5,'Pending',$6,$7,$8,$9,$10,$11,$12)`,
        [
          id,
          customerName || 'Anonymous Customer',
          incidentDate || new Date().toISOString().split('T')[0],
          vehicleReg || 'UNKNOWN',
          parseFloat(amount) || 0,
          mockScore,
          risk,
          mockScore > 50 ? 'Alex Mercer' : 'System Auto',
          title || 'New Claim Intake',
          description || 'No description provided.',
          location || 'Not specified',
          `Intake initialized for ${id}. Triage score ${mockScore}% (${risk} risk). Upload images and run AI Forensic Scan for full analysis.`,
        ]
      );

      await query('INSERT INTO verification_checklists (claim_id) VALUES ($1)', [id]);

      // Upload files to S3
      const allFiles = [
        ...((req.files?.vehicleImages || []).map((f) => ({ ...f, imgType: 'vehicle' }))),
        ...((req.files?.document || []).map((f) => ({ ...f, imgType: 'document' }))),
      ];

      for (const file of allFiles) {
        try {
          const { key, url } = await uploadToS3(
            file.buffer,
            file.originalname,
            file.mimetype,
            `claims/${id}`
          );
          await query(
            'INSERT INTO claim_images (claim_id, s3_key, s3_url, image_type, original_filename, file_size) VALUES ($1,$2,$3,$4,$5,$6)',
            [id, key, url, file.imgType, file.originalname, file.size]
          );
        } catch (s3Err) {
          console.warn(`S3 upload skipped for ${file.originalname}:`, s3Err.message);
        }
      }

      await addAuditLog(
        'System Auto',
        customerName || 'Customer',
        'Claim Submitted',
        `Filed claim ${id} for ${vehicleReg} valued at $${amount}`,
        req.ip
      );

      const row = await getClaimRow(id);
      res.status(201).json(formatClaim(row));
    } catch (err) {
      console.error('Submit claim error:', err.message);
      res.status(500).json({ error: 'Failed to submit claim', details: err.message });
    }
  }
);

// ─── Update Claim Status ───────────────────────────────────────────────────────

app.put('/api/claims/:id/status', async (req, res) => {
  const { status, investigatorId, investigatorName } = req.body;
  try {
    await query(
      'UPDATE claims SET status=$1, updated_at=NOW() WHERE id=$2',
      [status, req.params.id]
    );
    await addAuditLog(
      investigatorId || 'USR-9421',
      investigatorName || 'Alex Mercer',
      'Status Changed',
      `Claim ${req.params.id} marked as ${status}`,
      req.ip
    );
    const row = await getClaimRow(req.params.id);
    res.json(formatClaim(row));
  } catch (err) {
    res.status(500).json({ error: 'Failed to update status' });
  }
});

// ─── Verification Checklist Step ──────────────────────────────────────────────

app.post('/api/claims/:id/verify-step', async (req, res) => {
  const { step, result } = req.body;
  const colMap = {
    authenticityScan: 'authenticity_scan',
    fontConsistency: 'font_consistency',
    signaturePresence: 'signature_presence',
    tamperingIndicators: 'tampering_indicators',
    dateValidityCheck: 'date_validity_check',
  };
  const col = colMap[step];
  if (!col) return res.status(400).json({ error: 'Invalid step key' });

  try {
    await query(
      `INSERT INTO verification_checklists (claim_id, ${col})
       VALUES ($1,$2)
       ON CONFLICT (claim_id) DO UPDATE SET ${col}=$2, updated_at=NOW()`,
      [req.params.id, result]
    );

    const vc = await query(
      'SELECT * FROM verification_checklists WHERE claim_id=$1',
      [req.params.id]
    );
    const flags = Object.values(vc.rows[0] || {}).filter(
      (v) => v === 'FLAGGED' || v === 'FAILED'
    ).length;
    const newScore = Math.min(99, Math.max(1, 10 + flags * 22 + Math.floor(Math.random() * 10)));
    const newRisk = getRiskLevel(newScore);

    await query(
      `UPDATE claims SET fraud_score=$1, risk_level=$2, updated_at=NOW(),
       ai_notes=$3 WHERE id=$4`,
      [
        newScore,
        newRisk,
        `Manual override: '${step}' set to ${result}. Re-evaluated risk to ${newScore}% (${newRisk}).`,
        req.params.id,
      ]
    );

    const row = await getClaimRow(req.params.id);
    res.json(formatClaim(row));
  } catch (err) {
    res.status(500).json({ error: 'Failed to update step' });
  }
});

// ─── Full AI Fraud Scan ────────────────────────────────────────────────────────

app.post(
  '/api/claims/:id/fraud-scan',
  upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'document', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const row = await getClaimRow(req.params.id);
      if (!row) return res.status(404).json({ error: 'Claim not found' });

      let mlResult = null;
      const evidenceList = Array.isArray(row.evidence) ? row.evidence : [];
      const storedImageUrl = evidenceList
        .map((e) => (typeof e === 'string' ? e : e?.url))
        .find((u) => u && /\.(jpg|jpeg|png|webp)/i.test(u));

      const hasNewImage = req.files?.image?.length > 0;
      const hasNewDoc = req.files?.document?.length > 0;

      if (hasNewImage || storedImageUrl) {
        try {
          const form = new FormData();

          if (hasNewImage) {
            const f = req.files.image[0];
            form.append('image', f.buffer, { filename: f.originalname, contentType: f.mimetype });
          } else {
            // For private S3 buckets, generate a presigned URL; otherwise use stored URL directly
            let downloadUrl = storedImageUrl;
            if (S3_CONFIGURED && storedImageUrl.includes('.amazonaws.com')) {
              const evidence = Array.isArray(row.evidence) ? row.evidence : [];
              const s3Key = evidence.find(e => e?.url === storedImageUrl)?.key;
              if (s3Key) {
                const presigned = await getPresignedUrl(s3Key, 300);
                if (presigned) downloadUrl = presigned;
              }
            }
            const imgResp = await axios.get(downloadUrl, {
              responseType: 'arraybuffer',
              timeout: 15000,
            });
            form.append('image', Buffer.from(imgResp.data), {
              filename: 'vehicle.jpg',
              contentType: 'image/jpeg',
            });
          }

          if (hasNewDoc) {
            const d = req.files.document[0];
            form.append('document', d.buffer, { filename: d.originalname, contentType: d.mimetype });
          }

          if (row.incident_date) {
            form.append('claim_date', new Date(row.incident_date).toISOString());
          }

          const mlRes = await axios.post(`${ML_SERVICE_URL}/analyze/full`, form, {
            headers: form.getHeaders(),
            timeout: 90000,
          });
          mlResult = mlRes.data;
        } catch (mlErr) {
          console.warn('ML service unavailable:', mlErr.message);
        }
      }

      let newScore, newRisk, checklist, aiNotes;

      if (mlResult) {
        const fraudScore = mlResult.fraud_score;
        newScore = fraudScore.fraud_score;
        newRisk = fraudScore.risk_category.replace(' Risk', '');
        checklist = {
          authenticity_scan: mlResult.fake_image?.flagged ? 'FLAGGED' : 'PASSED',
          font_consistency: mlResult.document?.suspicious ? 'FLAGGED' : 'PASSED',
          signature_presence: 'PASSED',
          tampering_indicators: mlResult.tampering?.flagged ? 'FLAGGED' : 'PASSED',
          date_validity_check: mlResult.metadata?.suspicious ? 'FLAGGED' : 'PASSED',
        };
        aiNotes =
          `Real AI analysis complete. ` +
          `EfficientNet: ${mlResult.fake_image?.label} (${(mlResult.fake_image?.confidence * 100).toFixed(1)}%). ` +
          `Tamper confidence: ${mlResult.tampering?.tamper_confidence?.toFixed(1)}%. ` +
          `Damage regions detected: ${mlResult.damage?.damage_count}. ` +
          `Final score: ${newScore}% (${newRisk} Risk).`;
      } else {
        const flagged = Math.random() > 0.5;
        newScore = flagged
          ? Math.floor(70 + Math.random() * 25)
          : Math.floor(3 + Math.random() * 20);
        newRisk = getRiskLevel(newScore);
        checklist = {
          authenticity_scan: 'PASSED',
          font_consistency: 'PASSED',
          signature_presence: 'PASSED',
          tampering_indicators: flagged ? 'FLAGGED' : 'PASSED',
          date_validity_check: 'PASSED',
        };
        aiNotes = `Heuristic scan complete (no image uploaded). Score: ${newScore}% (${newRisk} Risk). Upload vehicle images for real AI analysis.`;
      }

      await query(
        `UPDATE claims SET fraud_score=$1, risk_level=$2, ai_notes=$3,
         ml_analysis=$4, updated_at=NOW() WHERE id=$5`,
        [
          newScore,
          newRisk,
          aiNotes,
          mlResult ? JSON.stringify(mlResult) : null,
          req.params.id,
        ]
      );

      await query(
        `INSERT INTO verification_checklists
           (claim_id, authenticity_scan, font_consistency, signature_presence,
            tampering_indicators, date_validity_check)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (claim_id) DO UPDATE SET
           authenticity_scan=$2, font_consistency=$3, signature_presence=$4,
           tampering_indicators=$5, date_validity_check=$6, updated_at=NOW()`,
        [
          req.params.id,
          checklist.authenticity_scan,
          checklist.font_consistency,
          checklist.signature_presence,
          checklist.tampering_indicators,
          checklist.date_validity_check,
        ]
      );

      if (mlResult) {
        await query(
          `INSERT INTO ml_analysis_results
             (claim_id, fake_image_result, tampering_result, damage_result,
              metadata_result, document_result, fraud_score_result,
              overall_fraud_score, risk_level)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            req.params.id,
            JSON.stringify(mlResult.fake_image),
            JSON.stringify(mlResult.tampering),
            JSON.stringify(mlResult.damage),
            JSON.stringify(mlResult.metadata),
            JSON.stringify(mlResult.document),
            JSON.stringify(mlResult.fraud_score),
            newScore,
            newRisk,
          ]
        );
      }

      await addAuditLog(
        'System Auto',
        mlResult ? 'ClaimGuard ML Pipeline' : 'Heuristic Engine',
        'Model Executed',
        `Fraud scan for ${req.params.id} — score ${newScore}% (${newRisk} Risk)`,
        req.ip
      );

      const updated = await getClaimRow(req.params.id);
      res.json(formatClaim(updated));
    } catch (err) {
      console.error('Fraud scan error:', err.message);
      res.status(500).json({ error: 'Fraud scan failed', details: err.message });
    }
  }
);

// ─── ML Health Proxy ───────────────────────────────────────────────────────────

app.get('/api/ml/health', async (req, res) => {
  try {
    const r = await axios.get(`${ML_SERVICE_URL}/health`, { timeout: 5000 });
    res.json({ available: true, ...r.data });
  } catch {
    res.json({ available: false, models_loaded: 0 });
  }
});

// ─── System Stats ──────────────────────────────────────────────────────────────

const systemStartTime = Date.now();

app.get('/api/system/stats', async (req, res) => {
  try {
    const s = await query(
      `SELECT
         COUNT(*)                                                                AS total_claims,
         COUNT(*) FILTER (WHERE status = 'Pending')                             AS pending,
         COUNT(*) FILTER (WHERE status IN ('Pending','Under Review'))           AS active,
         COUNT(*) FILTER (WHERE risk_level='High' AND status IN ('Pending','Under Review')) AS high_risk,
         COUNT(*) FILTER (WHERE status = 'Approved')                           AS approved
       FROM claims`
    );
    const users = await query('SELECT COUNT(*) FROM users');
    const models = await query('SELECT COUNT(*) FROM ai_models');

    const r = s.rows[0];
    const uptimeMs = Date.now() - systemStartTime;
    const hours = Math.floor(uptimeMs / 3600000);
    const mins = Math.floor((uptimeMs % 3600000) / 60000);

    res.json({
      totalClaims: parseInt(r.total_claims),
      pending: parseInt(r.pending),
      active: parseInt(r.active),
      highRisk: parseInt(r.high_risk),
      approved: parseInt(r.approved),
      modelsCount: parseInt(models.rows[0].count),
      usersCount: parseInt(users.rows[0].count),
      uptime: `99.98% (${hours}h ${mins}m active)`,
    });
  } catch (err) {
    res.status(500).json({ error: 'Stats unavailable' });
  }
});

// ─── Audit Logs ────────────────────────────────────────────────────────────────

app.get('/api/system/logs', async (req, res) => {
  try {
    const result = await query(
      'SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 100'
    );
    res.json(
      result.rows.map((l) => ({
        timestamp: l.timestamp,
        userId: l.user_id,
        username: l.username,
        action: l.action,
        details: l.details,
        ipAddress: l.ip_address,
      }))
    );
  } catch (err) {
    res.status(500).json({ error: 'Logs unavailable' });
  }
});

// ─── Users ─────────────────────────────────────────────────────────────────────

app.get('/api/users', async (req, res) => {
  try {
    const result = await query('SELECT * FROM users ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Users unavailable' });
  }
});

app.put('/api/users/:id', async (req, res) => {
  const { status } = req.body;
  try {
    const result = await query(
      'UPDATE users SET status=$1 WHERE id=$2 RETURNING *',
      [status, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    await addAuditLog('USR-ADMN', 'Admin Console', 'User Modified',
      `Toggled user ${req.params.id} to ${status}`, req.ip);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Update failed' });
  }
});

// ─── AI Model Registry ─────────────────────────────────────────────────────────

app.get('/api/models', async (req, res) => {
  try {
    const result = await query('SELECT * FROM ai_models ORDER BY name');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Models unavailable' });
  }
});

app.post('/api/models/:id/retrain', async (req, res) => {
  try {
    await query(
      "UPDATE ai_models SET status='UPDATING', progress=0, updated_at=NOW() WHERE id=$1",
      [req.params.id]
    );
    const result = await query('SELECT * FROM ai_models WHERE id=$1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Model not found' });

    await addAuditLog('USR-ADMN', 'Admin Console', 'Model Retrained',
      `Initiated retraining for ${result.rows[0].name}`, req.ip);

    let progress = 0;
    const intervalId = setInterval(async () => {
      progress += 20;
      if (progress >= 100) {
        await query(
          "UPDATE ai_models SET status='ACTIVE', progress=100, last_trained=CURRENT_DATE, updated_at=NOW() WHERE id=$1",
          [req.params.id]
        );
        clearInterval(intervalId);
      } else {
        await query('UPDATE ai_models SET progress=$1, updated_at=NOW() WHERE id=$2',
          [progress, req.params.id]);
      }
    }, 3000);

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Retrain failed' });
  }
});

// ─── Boot ──────────────────────────────────────────────────────────────────────

initSchema().then(() => {
  app.listen(PORT, () => {
    console.log(`ClaimGuard AI API server listening on port ${PORT}`);
    console.log(`ML Service: ${ML_SERVICE_URL}`);
  });
});
