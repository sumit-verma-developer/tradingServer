import mongoose from "mongoose";

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    stock: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Stock",
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
    },
    price: {
      type: Number,
      required: true,
    },

    type: {
      type: Number,
      enum: ["buy", "sell"],
      required: true,
    },
    timestamps: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ["pending", "completed", "cancelled"],
      default: "pending",
    },
    remainingBalance: {
      type: Number,
      required: true,
      set:function(value){
        return parseFloat(value.toFixed(2));
      }
    },
  },
  { timestamps: true }
);

 const Order = mongoose.model("Order", orderSchema);

 export default Order