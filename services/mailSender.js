import OtpGenerator from "otp-generator";
import nodemailer from "nodemailer";
import fs from "fs";
import InlineCss from "inline-css";

export const mailSender = async (email, otp, otp_type) => {
  let htmlContent = fs.readFileSync("./otp_template.html", "utf-8");
  htmlContent = htmlContent.replace("TradingApp_otp", otp);
  htmlContent = htmlContent.replace("TradingApp_otp2", otp_type);

  const options = {
    // InlineCss requires a valid base URL to resolve any relative paths
    // Use an env var if provided, otherwise fall back to localhost
    url: process.env.APP_BASE_URL || "http://localhost:3000",
  };

  htmlContent = await InlineCss(htmlContent, options);
  try {
    let transporter = nodemailer.createTransport({
      host: process.env.MAIL_HOST,
      port: process.env.MAIL_PORT,
      secure: false, // use SSL if required
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS,
      },
    });


    let info = await transporter.sendMail({
      from: process.env.MAIL_FROM,
      to: email,
      subject: "TradingApp OTP",
      html: htmlContent,
    });
    console.log("info", info);
    return info;
  } catch (error) {
    console.log(error);
    throw error;
  }
};

export const genrateOTP = () => {
  // Force digits-only 6-character OTP for all types
  return OtpGenerator.generate(6, {
    digits: true,
    lowerCaseAlphabets: false,
    upperCaseAlphabets: false,
    specialChars: false,
  });
};
