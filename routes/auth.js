import express from "express";
import {
  login,
  logout,
  refreshToken,
  register,
} from "../controllers/auth/auth.js";
import authenticatedUser from "../middleware/authentication.js";
import { getProfile, setLoginPinFirst, updateprofile, verifyPin } from "../controllers/auth/user.js";
import { uploadBiometrics, verifyBiometrics } from "../controllers/auth/biometrics.js";
import { sendOtp, VerifyOTP } from "../controllers/auth/otp.js";
import { checkEmail } from "../controllers/auth/email.js";
import { signInWithOauth } from "../controllers/auth/oauth.js";

const router = express.Router();

router.post("/refresh-token", refreshToken);
router.post("/register", register);
router.post("/login", login);
router.post("/logout", authenticatedUser, logout);
router.post("/check-email", checkEmail);
router.post("/oauth", signInWithOauth);
router.post("/verify-otp", VerifyOTP);
router.post("/send-otp", sendOtp);

router
  .route("/profile")
  .get(authenticatedUser, getProfile)
  .put(authenticatedUser, updateprofile);

router.post("/set-pin", authenticatedUser, setLoginPinFirst);
router.post("/verify-pin", authenticatedUser, verifyPin);
router.post("/upload-biometric", authenticatedUser, uploadBiometrics);
router.post("/verify-biometric", authenticatedUser, verifyBiometrics);
router.post("/refresh-token", refreshToken);
router.post("/logout", authenticatedUser, logout);

export default router;
