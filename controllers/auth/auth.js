import jwt from "jsonwebtoken";
import User from "../../models/user.js";
import {
  BadRequestError,
  UnauthenticatedError,
  NotFoundError,
} from "../../errors/index.js";
import { StatusCodes } from "http-status-codes";

const register = async (req, res) => {
  const { email, password, register_token } = req.body;
  if (!email || !password || !register_token) {
    throw new BadRequestError("Please provide all values");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  
  console.log("existing", existing);
  
  if (existing) {
    throw new BadRequestError("User already exists");
  }


  let payload;
  try {
    payload = jwt.verify(register_token, process.env.REGISTER_SECRET);
    console.log("payload", payload);
    
    if (payload.email !== normalizedEmail) {
      throw new BadRequestError("Invalid register token");
    }

    const newUser = await User.create({ email: normalizedEmail, password });
    const access_token = newUser.createAccessToken();
    const refresh_token = newUser.createRefreshToken();

    res.status(StatusCodes.CREATED).json({
      user: {
        name: newUser.name || "",
        userId: newUser._id,
        email: newUser.email,
      },
      tokens: { access_token, refresh_token },
    });
  } catch (err) {
    throw new BadRequestError("Invalid register token");
  }
};

const login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    throw new BadRequestError("Please provide email and password");
  }
  const user = await User.findOne({ email });
  if (!user) {
    throw new UnauthenticatedError("Invalid credentials");
  }
  const isPasswordMatch = await user.comparePassword(password);
  if (!isPasswordMatch) {
    let message;
    const remainingMinutes = Math.ceil(
      (user.blocked_until_password - Date.now()) / (1000 * 60)
    );
    if (
      user.blocked_until_password &&
      user.blocked_until_password > Date.now()
    ) {
      message = `your account  is blocked for password . Please try again after ${remainingMinutes} minutes`;
    } else {
      const attemptsRemaining = 3 - user.wrong_password_attempts;
      message =
        attemptsRemaining > 0
          ? `Invalid Password. ${attemptsRemaining} attempts remaining.`
          : "Invalid Login attempts exceeded. Please try again after 30 minutes";
    }
    throw new UnauthenticatedError(message);
  }
  const access_token = user.createAccessToken();
  const refresh_token = user.createRefreshToken();
  let phone_exist = false;
  let login_pin_exist = false;
  if (user.phone_number) {
    phone_exist = true;
  }
  if (user.login_pin) {
    login_pin_exist = true;
  }
  res.status(StatusCodes.OK).json({
    user: {
      name: user.name || "",
      userId: user._id,
      email: user.email,
      phone_exist: phone_exist,
      login_pin_exist: login_pin_exist,
    },
    tokens: { access_token, refresh_token },
  });
};

const refreshToken = async (req, res) => {
  const { type, refresh_token } = req.body;
  if (!type || !["sockets", "app"].includes(type) || !refresh_token) {
    throw new BadRequestError("Invalid Body");
  }

  try {
    let accessToken, newRefreshToken;

    if (type === "app") {
      ({ access_token: accessToken, newRefreshToken } =
        await genrateRefreshTokens(
          refresh_token,
          process.env.REFRESH_TOKEN_SECRET,
          process.env.REFRESH_TOKEN_EXPIRY,
          process.env.JWT_SECRET,
          process.env.ACCESS_TOKEN_EXPIRY
        ));
    } else if (type === "sockets") {
      ({ access_token: accessToken, newRefreshToken } =
        await genrateRefreshTokens(
          refresh_token,
          process.env.REFRESH_SOCKET_TOKEN_SECRET,
          process.env.REFRESH_SOCKET_TOKEN_EXPIRY,
          process.env.SOCKET_TOKEN_SECRET,
          process.env.SOCKET_TOKEN_EXPIRY
        ));
    }

    res
      .status(StatusCodes.OK)
      .json({ access_token: accessToken, refresh_token: newRefreshToken });
  } catch (error) {
    throw new BadRequestError("Invalid refresh token");
  }
};

const genrateRefreshTokens = async (
  token,
  refresh_secret,
  refresh_expiry,
  access_secret,
  access_expiry
) => {
  try {
    const payload = jwt.verify(token, refresh_secret);
    const userId = payload.id || payload.userId;
    if (!userId) throw new BadRequestError("Invalid token payload");
    const user = await User.findById(userId);
    if (!user) throw new NotFoundError("User not found");

    const access_token = jwt.sign(
      { id: user._id, name: user.name },
      access_secret,
      {
        expiresIn: access_expiry,
      }
    );
    const newRefreshToken = jwt.sign(
      { id: user._id, name: user.name },
      refresh_secret,
      {
        expiresIn: refresh_expiry,
      }
    );
    return { access_token, newRefreshToken };
  } catch (error) {
    throw new BadRequestError("Invalid refresh token");
  }
};

const logout = async (req, res) => {
  const access_token = req.header("Authorization")?.split(" ")[1];
  const decoded = jwt.decode(access_token, process.env.JWT_SECRET);
  const userId = decoded.id;
  await User.updateOne(
    { _id: userId },
    {
      $unset: {
        biometric_key: 1,
      },
    }
  );
  res.status(StatusCodes.OK).json({ msg: "Logout successful" });
};



export {
  register,
  login,
  refreshToken,
  logout,
};
