export interface TradeOrderDto {
  docId: string;
  docType: 'tradeOrder';
  data: {
    tradeOrderNumber: string; // e.g. "TRD-20240115-042"
    instrumentId: string;     // e.g. "AAPL", "EUR/USD"
    quantity: number;
    settlementDate: string;   // ISO 8601 UTC — T+1 or T+2 target settlement date
  };
}
