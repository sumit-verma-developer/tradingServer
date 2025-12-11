import jwt from "jsonwebtoken";
import { BadRequestError, NotFoundError } from "../../errors/index.js";
import Stock from "../../models/stocks.js";
import Holding from "../../models/holding.js";
import User from "../../models/user.js";
import Order from "../../models/order.js";
import { StatusCodes } from "http-status-codes";

const buystock = async (req, res) => {
  const { stock_id, quantity } = req.body;
  if (!stock_id || !quantity) {
    throw new BadRequestError("Please provide all values");
  }
  // Use the authenticated user injected by socket auth middleware
  const userId = req.user?.userId;
  if (!userId) {
    throw new BadRequestError("Missing authenticated user context");
  }

  try {
    const stock = await Stock.findById(stock_id);
    const buyPrice = stock.currentTradePrice;
    const totalprice = buyPrice * quantity;
    if (!stock) {
      throw new NotFoundError("Stock not found");
    }
    const currentUser = await User.findById(userId);
    if (!currentUser) {
      throw new NotFoundError("User not found");
    }
    if (currentUser.balance < totalprice) {
      throw new BadRequestError("Insufficient balance");
    }
    currentUser.balance -= totalprice;
    await currentUser.save();
    const newHolding = new Holding({
      user: userId,
      stock: stock_id,
      quantity,
      buyPrice,
    });
    await newHolding.save();

    const newOrder = new Order({
      user: userId,
      stock: stock_id,
      quantity,
      price: buyPrice,
      remainingBalance: currentUser.balance,
      type: "buy",
    });
    await newOrder.save();

    res.status(StatusCodes.CREATED).json({
      msg: "Holding placed successfully",
      data: newHolding,
    });
  } catch (error) {
    throw new BadRequestError(error.message + " Failed to place order");
  }
};

const sellStock = async (req, res) => {
  const { holding_id, quantity } = req.body;
  if (!holding_id || !quantity) {
    throw new BadRequestError("Please provide all values");
  }

  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : null;
  if (!token) {
    throw new BadRequestError("Missing authorization token");
  }
  const decoded = jwt.verify(token, process.env.SOCKET_TOKEN_SECRET);
  const userId = decoded.id;

  try {
    const holding = await Holding.findById(holding_id);
    if (!holding || String(holding.user) !== String(userId)) {
      throw new NotFoundError("Holding not found");
    }

    if (holding.quantity < quantity) {
      throw new BadRequestError("you can't sell more than you hold");
    }
    if (quantity > holding.quantity) {
      throw new BadRequestError("you can't sell more than your own");
    }
    const stock = await Stock.findById(holding.stock._id);
    if (!stock) {
      throw new NotFoundError("Stock not found");
    }

    const sellprice = stock.currentTradePrice;
    const totalprice = sellprice * quantity;
    holding.quantity -= quantity;
    if (holding.quantity <= 0) {
      await Holding.findByIdAndDelete(holding_id);
    } else {
      await holding.save();
    }
    const currentUser = await User.findById(userId);
    if (!currentUser) {
      throw new NotFoundError("User not found");
    }

    if (holding.quantity < quantity) {
      throw new BadRequestError("Insufficient quantity");
    }

    currentUser.balance += totalprice;
    await currentUser.save();

    const newOrder = new Order({
      user: holding.user,
      stock: holding.stock,
      quantity,
      price: sellprice,
      remainingBalance: currentUser.balance,
      type: "sell",
    });
    await newOrder.save();

    res.status(200).json({
      msg: "Stock sold successfully",
      data: { orderId: newOrder._id, totalprice },
    });
  } catch (error) {
    throw new BadRequestError(error.message + " Failed to place order");
  }
};

const getAllHoldings = async (req, res) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : null;
  if (!token) {
    throw new BadRequestError("Missing authorization token");
  }
  const decoded = jwt.verify(token, process.env.SOCKET_TOKEN_SECRET);
  const userId = decoded.id;
  try {
    const holdings = await Holding.find({ user: userId }).populate({
      path: "stock",
      select: "-dayTimeSeries,-tenMinTimeSeries",
    });
    res.status(StatusCodes.OK).json({
      msg: "Holding fetched successfully",
      data: holdings,
    });
  } catch (error) {
    throw new BadRequestError(error.message + " Failed to fetch holdings");
  }
};

export { buystock, sellStock, getAllHoldings };
