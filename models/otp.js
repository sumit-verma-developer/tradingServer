import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { mailSender } from "../services/mailSender.js";

const otpSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
    },
    otp: {
      type: String,
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      expires: 60 * 5,
    },
    otp_type: {
      type: String,
      enum: ["phone", "email", "reset_password", "reset_pin"],
      required: true,
    },
  },
  { timestamps: true }
);

// otpSchema.pre("save", async function (next) {
//   if (this.isNew) {
//     await mailSender(
//       this.email,
//       "your OTP Code ",
//       `Your OTP code  is ${this.otp}. Please do not share this with anyone.`
//     );
//   }
//   next();
// });

otpSchema.pre("save", async function (next) {
  if (this.isNew) {
    const salt = await bcrypt.genSalt(10);
    await sendVerificationMail(this.email, this.otp, this.otp_type);
    this.otp = await bcrypt.hash(this.otp, salt);
  }
  next();
});

otpSchema.methods.compareOtp = async function (otp) {
  return await bcrypt.compare(otp, this.otp);
};

async function sendVerificationMail(email, otp, otp_type) {
  try {
    const mailResponse = await mailSender(email, otp, otp_type);
    return mailResponse;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

const Otp = mongoose.model("Otp", otpSchema);

export default Otp;
