import * as profileService from '../services/profile.service.js';
import { sendSuccess } from '../utils/response.js';

export async function getMe(req, res) {
  const profile = await profileService.getProfile(req.supabase, req.user);
  sendSuccess(res, profile, 'Profile loaded');
}

export async function updateMe(req, res) {
  const profile = await profileService.updateProfile(req.supabase, req.user, req.validated.body);
  sendSuccess(res, profile, 'Profile updated successfully');
}
