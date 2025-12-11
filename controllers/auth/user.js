import User from "../../models/user.js";
import { StatusCodes } from "http-status-codes";
import { BadRequestError, UnauthenticatedError } from "../../errors/index.js";
import jwt from "jsonwebtoken";
import { NotFoundError } from "../../errors/index.js";
import bcrypt from "bcryptjs";

const updateprofile = async (req, res) => {
  const { name, gender, date_of_birth } = req.body;
  const accessToken = req.headers.authorization.split(" ")[1];
  const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);

  const userId = decoded.id;

  const updateFeilds = {};
  if (name) updateFeilds.name = name;
  if (gender) updateFeilds.gender = gender;
  if (date_of_birth) updateFeilds.date_of_birth = date_of_birth;

  const updatedUser = await User.findByIdAndUpdate(userId, updateFeilds, {
    new: true,
    runValidators: true,
    select: "-password,-biometrickey -login_pin",
  });

  if (!updatedUser)
    throw new NotFoundError(`User not found with id: ${userId}`);

  res.status(StatusCodes.OK).json({
    success: true,
    user: updatedUser,
  });
};

const setLoginPinFirst = async (req, res) => {
  const { login_pin } = req.body;

  if (!login_pin) {
    throw new BadRequestError("Login pin must be 4 digits");
  }
  const accessToken = req.headers.authorization.split(" ")[1];
  const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);
  const userId = decoded.id;
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError(`No user with id : ${userId}`);
  }
  if (user.login_pin) {
    throw new BadRequestError("Login pin already set");
  }
  const salt = await bcrypt.genSalt(10);
  const hashedLoginPin = await bcrypt.hash(login_pin, salt);

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { login_pin: hashedLoginPin },
    { new: true, runValidators: true }
  );
  if (!updatedUser)
    throw new NotFoundError(`User not found with id: ${userId}`);
  const access_token = jwt.sign(
    { userId: userId },
    process.env.SOCKET_TOKEN_SECRET,
    {
      expiresIn: process.env.REFRESH_TOKEN_EXPIRY,
    }
  );

  const refresh_token = jwt.sign(
    { userId: userId },
    process.env.REFRESH_SOCKET_TOKEN_SECRET,
    {
      expiresIn: process.env.REFRESH_SOCKET_TOKEN_EXPIRY,
    }
  );

  res.status(StatusCodes.OK).json({
    success: true,
    socket_tokens: {
      socket_access_token: access_token,
      socket_refresh_token: refresh_token,
    },
    msg: "Login pin set successfully",
  });
};

const verifyPin = async (req, res) => {
  const { login_pin } = req.body;
  if (!login_pin || login_pin.length !== 4) {
    throw new BadRequestError("Login pin must be 4 digits");
  }
  const accessToken = req.headers.authorization.split(" ")[1];
  const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);
  const userId = decoded.id;
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError(`No user with id : ${userId}`);
  }
  if (!user.login_pin) {
    throw new BadRequestError("Login pin not set");
  }

  const isVerifyPin = await user.comparePIN(login_pin);
  if (!isVerifyPin) {
    let message;

    if (user.blocked_until_pin && user.blocked_until_pin > new Date()) {
      const blockedTime = Math.ceil(
        (user.blocked_until_pin - new Date()) / 60000
      );
      message = `Please try again after ${blockedTime} minutes`;
    } else {
      const attemptsRemaining = 3 - user.wrong_pin_attempts;
      message =
        attemptsRemaining > 0
          ? `Wrong PIN. ${attemptsRemaining} attempts remaining.`
          : "You have 3 wrong PIN attempts. Account locked.";
    }
    throw new UnauthenticatedError(message);
  }

  const access_token = jwt.sign(
    { userId: userId },
    process.env.SOCKET_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRY }
  );
  const refresh_token = jwt.sign(
    { userId: userId },
    process.env.REFRESH_SOCKET_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_SOCKET_TOKEN_EXPIRY }
  );

  return res.status(StatusCodes.OK).json({
    success: true,
    socket_tokens: {
      socket_access_token: access_token,
      socket_refresh_token: refresh_token,
    },
    msg: "Login pin verified successfully",
  });
};

const getProfile = async (req, res) => {
  const accessToken = req.headers.authorization.split(" ")[1];
  const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);
  const userId = decoded.id;
  const user = await User.findById(userId).select("-password -biometric_key");
  if (!user) {
    throw new NotFoundError(`No user with id : ${userId}`);
  }

  let pinExists = false;
  let phoneExists = false;
  if (user.login_pin) pinExists = true;
  if (user.phone_number) phoneExists = true;
  res.status(StatusCodes.OK).json({
    userId: user.id,
    email: user.email,
    phone_exist: phoneExists,
    name: user.name,
    login_pin_exist: pinExists,
    balance: user.balance.toFixed(2),
  });
};

export { setLoginPinFirst, verifyPin, getProfile, updateprofile };
