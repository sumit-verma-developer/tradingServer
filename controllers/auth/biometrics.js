import { StatusCodes } from "http-status-codes";
import User from "../../models/user.js";
import { BadRequestError, UnauthenticatedError } from "../../errors/index.js";
import jwt from "jsonwebtoken";
import NodeRSA from "node-rsa";

const uploadBiometrics = async (req, res) => {
  const { public_key } = req.body;
  if (!public_key) {
    throw new BadRequestError("Public key is required");
  }
  const accessToken = req.headers.authorization.split(" ")[1];
  const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);
  const userId = decoded.id;

  const updateUser = await User.findByIdAndUpdate(
    userId,
    { biometrics: public_key },
    { new: true }
  );
  if (!userId) {
    throw new UnauthenticatedError("User not found");
  }

  res
    .status(StatusCodes.OK)
    .json({ message: "Biometrics uploaded successfully" });
};

const verifyBiometrics = async (req, res) => {
  const { signature } = req.body;
  if (!signature) {
    throw new BadRequestError("Signature is required");
  }
  const accessToken = req.headers.authorization.split(" ")[1];
  const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);
  const userId = decoded.id;
  const user = await User.findById(userId);
  if (!user.biometric_key) {
    throw new UnauthenticatedError("biometricKey not found");
  }
  //   const key = new NodeRSA(user.biometric_key);
  const isVerifiedSignature = await verifySignature(
    signature,
    user.id,
    user.biometric_key
  );
  if (!isVerifiedSignature) {
    throw new UnauthenticatedError("invalid signature");
  }
  const access_token = jwt.sign(
    { id: userId },
    process.env.SOCKET_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRY }
  );
  const refresh_token = jwt.sign(
    { id: userId },
    process.env.REFRESH_SOCKET_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_SOCKET_TOKEN_EXPIRY }
  );

  (user.blocked_until_pin = null),
    (user.wrong_password_attempts = 0),
    await user.save(),
    res.status(StatusCodes.OK).json({
      success: true,
      socket_token: access_token,
      refresh_token: refresh_token,
      message: "Biometrics verified successfully",
    });
};

async function verifySignature(signature, payload, public_key) {
  const Public_key_Buffer = Buffer.from(public_key, "base64");
  const key = new NodeRSA(Public_key_Buffer);
  const signedData = key.importKey(Public_key_Buffer, "public-der");
  const signatureVerified = signedData.verify(
    Buffer.from(payload),
    signature,
    "utf8"
  );
  return signatureVerified;
}

export { uploadBiometrics, verifyBiometrics };
