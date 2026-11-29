import { Router } from 'express';
import * as controller from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.js';
import { updateProfileSchema } from '../validators/profile.validator.js';

const router = Router();
router.get('/me', controller.getMe);
router.put('/me', validate({ body: updateProfileSchema }), controller.updateMe);
export default router;
