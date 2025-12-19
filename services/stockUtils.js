import { NotFoundError } from "../errors/index.js";
import Stock from "../models/stocks.js";

const roundToTwoDecimals = (num) => {
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

// Generate or update a 1-minute candle and current price for a stock symbol
const generateStockData = async (symbol) => {
  const now = new Date();
  const minChange = -0.02; // -2%
  const maxChange = 0.02; // +2%
  const trendChange = 0.005; // +0.5%/-0.5%

  // Choose a simple trend bias
  const trendType = Math.random();
  let trendModifier = 0;
  if (trendType < 0.33) {
    trendModifier = 0; // neutral
  } else if (trendType < 0.66) {
    trendModifier = trendChange; // slight uptrend
  } else {
    trendModifier = -trendChange; // slight downtrend
  }

  // We will derive close/high/low relative to currentTradePrice stored in DB;
  // open for a new minute candle uses the existing currentTradePrice.
  const timestamp = now.toISOString();
  const minuteKey = timestamp.slice(0, 16); // YYYY-MM-DDTHH:MM
  const time = Math.floor(now.getTime() / 1000);

  // Random change percentage relative to currentTradePrice (resolved server-side by us)
  const changePercentage =
    Math.random() * (maxChange - minChange) + minChange + trendModifier;

  // For high/low variations
  const patternType = Math.random();

  // Pipeline update to avoid optimistic concurrency conflicts
  const updatePipeline = [
    {
      $set: {
        dayTimeSeries: {
          $let: {
            vars: {
              base: "$currentTradePrice",
              newClose: {
                $round: [
                  {
                    $multiply: [
                      "$currentTradePrice",
                      { $add: [1, changePercentage] },
                    ],
                  },
                  2,
                ],
              },
              lastIndex: { $subtract: [{ $size: "$dayTimeSeries" }, 1] },
              last: {
                $arrayElemAt: [
                  "$dayTimeSeries",
                  { $subtract: [{ $size: "$dayTimeSeries" }, 1] },
                ],
              },
            },
            in: {
              $cond: [
                {
                  $and: [
                    { $gt: [{ $size: "$dayTimeSeries" }, 0] },
                    {
                      $eq: [
                        { $substrBytes: ["$$last.timestamp", 0, 16] },
                        minuteKey,
                      ],
                    },
                  ],
                },
                {
                  $concatArrays: [
                    {
                      $slice: [
                        "$dayTimeSeries",
                        { $subtract: [{ $size: "$dayTimeSeries" }, 1] },
                      ],
                    },
                    [
                      {
                        $mergeObjects: [
                          "$$last",
                          {
                            high: {
                              $round: [
                                {
                                  $max: [
                                    "$$last.high",
                                    {
                                      $add: [
                                        "$$newClose",
                                        { $multiply: [Math.random(), 1] },
                                      ],
                                    },
                                  ],
                                },
                                2,
                              ],
                            },
                            low: {
                              $round: [
                                {
                                  $min: [
                                    "$$last.low",
                                    {
                                      $subtract: [
                                        "$$newClose",
                                        { $multiply: [Math.random(), 1] },
                                      ],
                                    },
                                  ],
                                },
                                2,
                              ],
                            },
                            close: "$$newClose",
                          },
                        ],
                      },
                    ],
                  ],
                },
                [
                  {
                    timestamp,
                    time,
                    _internal_originalTime: time,
                    open: "$$base",
                    high: {
                      $round: [
                        { $add: ["$$base", { $multiply: [Math.random(), 2] }] },
                        2,
                      ],
                    },
                    low: {
                      $round: [
                        {
                          $subtract: [
                            "$$base",
                            { $multiply: [Math.random(), 2] },
                          ],
                        },
                        2,
                      ],
                    },
                    close: "$$newClose",
                  },
                ],
              ],
            },
          },
        },
        currentTradePrice: {
          $round: [
            {
              $multiply: [
                "$currentTradePrice",
                { $add: [1, changePercentage] },
              ],
            },
            2,
          ],
        },
      },
    },
    { $set: { dayTimeSeries: { $slice: ["$dayTimeSeries", -390] } } },
  ];

  const result = await Stock.updateOne({ symbol }, updatePipeline);
  if (result.matchedCount === 0) {
    throw new NotFoundError(`Stock with symbol ${symbol} not found`);
  }

  return true;
};

// Aggregate last 10 minutes into a 10-min candle for a stock symbol
const store10Min = async (symbol) => {
  const now = new Date();
  const timestamp = now.toISOString();
  const time = Math.floor(now.getTime() / 1000);

  // Read-only fetch to compute candle base, using lean to avoid Mongoose docs
  const stock = await Stock.findOne({ symbol }).lean();
  if (!stock) {
    throw new NotFoundError("Stock not found");
  }

  const currentPrice = stock.currentTradePrice;
  const latestItem =
    Array.isArray(stock.dayTimeSeries) && stock.dayTimeSeries.length
      ? stock.dayTimeSeries[stock.dayTimeSeries.length - 1]
      : null;

  const candleBase = latestItem || {
    open: currentPrice,
    high: currentPrice,
    low: currentPrice,
    close: currentPrice,
  };

  const tenMinCandle = {
    timestamp,
    time,
    _internal_originalTime: time,
    open: roundToTwoDecimals(candleBase.open),
    high: roundToTwoDecimals(candleBase.high),
    low: roundToTwoDecimals(candleBase.low),
    close: roundToTwoDecimals(candleBase.close),
  };

  await Stock.updateOne(
    { symbol },
    { $push: { tenMinTimeSeries: tenMinCandle } }
  );
  return true;
};

export { store10Min, generateStockData };
