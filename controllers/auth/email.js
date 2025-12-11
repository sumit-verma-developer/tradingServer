import User from "../../models/user.js";
import { StatusCodes } from "http-status-codes";
import { BadRequestError } from "../../errors/index.js";
import { genrateOTP } from "../../services/mailSender.js";
import Otp from "../../models/otp.js";

const checkEmail = async (req, res) => {
  const { email } = req.body;

  
  if (!email) {
    throw new BadRequestError("Email is required");
  }
  let isExist = true;

  let user = await User.findOne({ email });
 
  if (!user) {
    const otp = await genrateOTP();
    
 await Otp.create({ email, otp, otp_type: "email" });
    isExist = false;
  }
  res.status(StatusCodes.OK).json({ isExist });
};

export { checkEmail };
