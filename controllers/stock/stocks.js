import { StatusCodes } from "http-status-codes";
import { BadRequestError, NotFoundError } from "../../errors/index.js";
import Stock from "../../models/stocks.js";

const registerStock = async (req, res) => {
  const { symbol, companyName, iconUrl, lastDayTradePrice, currentTradePrice } =
    req.body;

  if (
    !symbol ||
    !companyName ||
    !iconUrl ||
    lastDayTradePrice === undefined ||
    currentTradePrice === undefined
  ) {
    throw new BadRequestError("Please provide all values");
  }

  try {
    const stockAlreadyExists = await Stock.findOne({ symbol });
    if (stockAlreadyExists) {
      throw new BadRequestError("Stock already exists");
    }

    const stock = await Stock.create({
      symbol,
      companyName,
      iconUrl,
      lastDayTradePrice,
      currentTradePrice,
    });
    await stock.save();
    res.status(StatusCodes.CREATED).json({
      msg: "Stock added successfully",
      data: stock,
    });
  } catch (error) {
    throw new BadRequestError(error.message || "Failed to register stock");
  }
};

const getAllStocks = async (req, res) => {
  try {
    const stocks = await Stock.find({}).select(
      "-datTimeSeries,-tenMinTimeSeries"
    );
    res.status(StatusCodes.OK).json({
      msg: "Stocks fetched successfully",
      data: stocks,
    });
  } catch (error) {
    throw new BadRequestError(error.message || "Failed to fetch stocks");
  }
};

const getStockBySymbol = async (req, res) => {
  try {
    const { symbol } = req.params;
    const stock = await Stock.findOne({ symbol }).select(
      "-datTimeSeries,-tenMinTimeSeries"
    );
    if (!stock) {
      throw new NotFoundError("Stock not found");
    }
    res.status(StatusCodes.OK).json({
      msg: "Stock fetched successfully",
      data: stock,
    });
  } catch (error) {
    throw new BadRequestError(error.message + "Failed to fetch stock");
  }
};

export { registerStock, getAllStocks, getStockBySymbol };
