import User from "../../models/user.js";
import jwt from "jsonwebtoken";
import { StatusCodes } from "http-status-codes";
import { BadRequestError } from "../../errors/index.js";
import { genrateOTP } from "../../services/mailSender.js";
import Otp from "../../models/otp.js";

const VerifyOTP = async (req, res, next) => {
  const { email, otp, otp_type, data } = req.body;
  const normalizedEmail = email?.trim().toLowerCase();

  if (!normalizedEmail || !otp || !otp_type) {
    throw new BadRequestError("Please provide email, OTP, OTP type, and data");
  } else if (otp_type != "email" && !data) {
    throw new BadRequestError("Please provide all required data");
  }
  const OtpRecord = await Otp.findOne({ email: normalizedEmail, otp_type })
    .sort({ createdAt: -1 })
    .limit(1);

  if (!OtpRecord) {
    throw new BadRequestError("Invalid OTP or Otp expired");
  }

  const isVerified = await OtpRecord.compareOtp(otp);

  if (!isVerified) {
    throw new BadRequestError("OTP record not found");
  }

  await Otp.findByIdAndDelete(OtpRecord.id);

  switch (otp_type) {
    case "phone":
      await User.findOneAndUpdate({ email: normalizedEmail }, { phone_number: data });
      break;
    case "email":
      break;
    case "reset_pin":
      if (!data || data.length != 4) {
        throw new BadRequestError("PIN Should be 4 Digit");
      }
      await User.updatePIN(normalizedEmail, data);
      break;
    case "reset_password":
      await User.updatePassword(normalizedEmail, data);
      break;
    default:
      throw new BadRequestError("Invalid OTP Request type");
  }

  const user = await User.findOne({ email: normalizedEmail });
  if (otp_type == "email" && !user) {
    const register_token = jwt.sign({ email: normalizedEmail }, process.env.REGISTER_SECRET, {
      expiresIn: process.env.REGISTER_SECRET_EXPIRY,
    });
    return res.status(StatusCodes.OK).json({
      msg: "Otp Verified Successfully, Please Register",
      register_token,
    });
  }
  res.status(StatusCodes.OK).json({ msg: "Otp Verified Successfully" });
};

const sendOtp = async (req, res, next) => {
  const { email, otp_type } = req.body;
  const normalizedEmail = email?.trim().toLowerCase();
  if (!email || !otp_type) {
    throw new BadRequestError("Please provide email and OTP type");
  }
  const user = await User.findOne({ email: normalizedEmail });

  if (!user && otp_type == "phone") {
    throw new BadRequestError("User not found");
  }
  if (user && otp_type == "email") {
    throw new BadRequestError("User already exists");
  }
  if (otp_type == "phone" && user.phone_number) {
    throw new BadRequestError("phone number  already  exists");
  }
  const otp = genrateOTP(otp_type);
  await Otp.create({ email: normalizedEmail, otp, otp_type });
  res.status(StatusCodes.OK).json({ msg: "Otp Sent Successfully" });
};

export { VerifyOTP, sendOtp };
