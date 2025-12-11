import cron from "node-cron";
import Stock from "../models/stocks.js";
import { store10Min, generateStockData } from "../services/stockUtils.js";

const holidays = ["2025-11-24", "2025-12-01"];

const isTradingHour = () => {
  const now = new Date();
  const dayOfWeek = now.getDay(); //-0- (Sunday) • to 6• (Saturday)
  const isweekday = dayOfWeek > 0 && dayOfWeek < 6; // Monday to Friday
  const isTradingTime =
    (now.getHours() === 9 && now.getMinutes() >= 30) ||
    (now.getHours() > 9 && now.getHours() < 15) ||
    (now.getHours() === 15 && now.getMinutes() <= 30);
  //-9:30 AM to 3:30 - PM
  const today = new Date().toISOString().slice(0, 10);
  return isweekday && isTradingTime && !holidays.includes(today);
};

// Check if today is a valid trading day (weekday and not a holiday)
const isNewTradeDay = () => {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const isweekday = dayOfWeek > 0 && dayOfWeek < 6;
  const today = now.toISOString().slice(0, 10);
  return isweekday && !holidays.includes(today);
};

const scheduleDayReset = () => {
  cron.schedule("15 9 * * 1-5", async () => {
    if (isNewTradeDay()) {
      await Stock.updateMany({}, [
        {
          $set: {
            dayTimeSeries: [],
            tenMinTimeSeries: [],
            lastDayTradePrice: "$currentTradePrice",
          },
        },
      ]);
      console.log("Day reset completed at 9:15 AM");
    }
  });
};




const update10minCandles = () => {
  cron.schedule("*/10 * * * *", async () => {
    if (isTradingHour()) {
      const stocks = await Stock.find();

      for (const s of stocks) {
        await store10Min(s.symbol);
      }
    }
  });
};


const generateRandomDataEvery5Second = () => {
  cron.schedule("*/5 * * * * *", async () => {
    if (!isTradingHour()) {
      const stock = await Stock.find();
      stock.forEach(async (s) => {
        await generateStockData(s.symbol);
      });
    }
  });
};


export { scheduleDayReset, update10minCandles, generateRandomDataEvery5Second };