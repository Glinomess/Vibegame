import { Router } from 'express';
import { 
  getPrivacyPolicy, 
  requestDataDeletion, 
  exportUserData,
  gdprCompliance 
} from '../middleware/privacy.js';
import { authRateLimit } from '../middleware/rate-limit.js';

const router: Router = Router();

// Apply GDPR compliance middleware to all privacy routes
router.use(gdprCompliance);

// Privacy policy endpoint
router.get('/policy', getPrivacyPolicy);

// Data deletion request endpoint
router.post('/delete-data', authRateLimit, requestDataDeletion);

// Data export endpoint (for data portability)
router.get('/export/:userId', authRateLimit, exportUserData);

export default router;
