import { BadRequestError } from "../../errors/index.js";
import Order from "../../models/order.js";
import { StatusCodes } from "http-status-codes";
import jwt from "jsonwebtoken";

const getOrder = async (req, res) => {
  const accessToken = req.headers.authorization.split(" ")[1];
  const decoded = jwt.verify(accessToken, process.env.SOCKET_TOKEN_SECRET);
  const userId = decoded.id;
  try {
    const order = await Order.findOne({ user: userId })
      .sort({ createdAt: -1 })
      .populate({
        path: "user",
        select: "-password,-biometric,-login_pin",
      })
      .populate({
        path: "stock",
        select:
          "symbol companyName iconUrl lastDayTradePrice currentTradePrice",
      });

    if (!order) {
      throw new BadRequestError("Order not found");
    }
    res.status(StatusCodes.OK).json({
      msg: "Order fetched successfully",
      data: order,
    });
  } catch (error) {
    throw new BadRequestError(error.message + "Failed to fetch order");
  }

};

export { getOrder };
