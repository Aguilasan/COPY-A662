using System;
using System.Collections.Generic;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Linq;
using NinjaTrader.Cbi;
using NinjaTrader.Data;
using NinjaTrader.NinjaScript;
using NinjaTrader.NinjaScript.Indicators;

namespace NinjaTrader.NinjaScript.Indicators
{
    public class CopyA662Bridge : Indicator
    {
        private ClientWebSocket webSocket;
        private CancellationTokenSource cts;
        private bool isConnected = false;
        private bool isConnecting = false;
        private string masterAccountName = "Sim101";
        private System.Timers.Timer reconnectTimer;

        // Mapeo de configuración de cuentas esclavas
        private Dictionary<string, SlaveConfig> slaveAccounts = new Dictionary<string, SlaveConfig>();
        private Dictionary<string, int> expectedSlavePositions = new Dictionary<string, int>();

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Name = "CopyA662 WebSocket Bridge";
                Description = "Puente local entre NT8 y CopyA662 (React/Node.js).";
                Calculate = Calculate.OnEachTick;
                IsOverlay = true;
            }
            else if (State == State.DataLoaded)
            {
                Print("CopyA662: [Mensaje] Iniciando servicio de conexión local...");
                
                // Iniciar Timer de auto-reconexión
                reconnectTimer = new System.Timers.Timer(5000);
                reconnectTimer.Elapsed += ReconnectTimer_Elapsed;
                reconnectTimer.Start();
                
                // Forzar primer intento inmediatamente
                ConnectWebSocket();
                
                // Suscribirse a eventos de órdenes y ejecución en todas las cuentas actuales
                lock (Account.All)
                {
                    foreach (Account acc in Account.All)
                    {
                        acc.AccountItemUpdate += OnAccountItemUpdate;
                        acc.PositionUpdate += OnPositionUpdate;
                    }
                }
            }
            else if (State == State.Terminated)
            {
                if (reconnectTimer != null)
                {
                    reconnectTimer.Stop();
                    reconnectTimer.Dispose();
                }
                DisconnectWebSocket();
                
                lock (Account.All)
                {
                    foreach (Account acc in Account.All)
                    {
                        acc.AccountItemUpdate -= OnAccountItemUpdate;
                        acc.PositionUpdate -= OnPositionUpdate;
                    }
                }
            }
        }

        protected override void OnBarUpdate()
        {
            // Logic handled by events, OnBarUpdate is not needed for copy trading
        }

        private void ReconnectTimer_Elapsed(object sender, System.Timers.ElapsedEventArgs e)
        {
            if (!isConnecting && (webSocket == null || webSocket.State != WebSocketState.Open))
            {
                Print("CopyA662: [Conectando] Intentando conectar al WS...");
                ConnectWebSocket();
            }
        }

        private async void ConnectWebSocket()
        {
            if (isConnecting) return;
            isConnecting = true;

            try
            {
                if (webSocket != null)
                {
                    webSocket.Dispose();
                }
                
                webSocket = new ClientWebSocket();
                cts = new CancellationTokenSource(TimeSpan.FromSeconds(3)); // Timeout
                Uri serverUri = new Uri("ws://127.0.0.1:3000");

                await webSocket.ConnectAsync(serverUri, cts.Token);
                isConnected = true;
                Print("CopyA662: [Conectado] al Hub exitosamente.");

                // Empezar a escuchar comandos asincrónicamente
                cts = new CancellationTokenSource(); // Nuevo token sin timeout para lectura
                _ = ReceiveLoop();

                // Enviar estado inicial forzado al Dashboard
                SendStateUpdate();
            }
            catch (Exception ex)
            {
                isConnected = false;
                Print("CopyA662: [Error] WS - " + ex.Message);
            }
            finally
            {
                isConnecting = false;
            }
        }

        private async Task ReceiveLoop()
        {
            var buffer = new byte[8192];
            while (webSocket != null && webSocket.State == WebSocketState.Open)
            {
                try
                {
                    var result = await webSocket.ReceiveAsync(new ArraySegment<byte>(buffer), cts.Token);
                    if (result.MessageType == WebSocketMessageType.Close)
                    {
                        await webSocket.CloseAsync(WebSocketCloseStatus.NormalClosure, string.Empty, CancellationToken.None);
                        isConnected = false;
                        Print("CopyA662: [Desconectado] Servidor WS cerró la conexión.");
                    }
                    else
                    {
                        string message = Encoding.UTF8.GetString(buffer, 0, result.Count);
                        ProcessCommand(message);
                    }
                }
                catch (OperationCanceledException)
                {
                    break;
                }
                catch (Exception)
                {
                    isConnected = false;
                    Print("CopyA662: [Error] Error en recepción de datos.");
                    break;
                }
            }
        }

        private void ProcessCommand(string json)
        {
            try
            {
                if (json.Contains("UPDATE_CONFIG"))
                {
                    string accId = ExtractJsonValue(json, "account");
                    string riskOption = ExtractJsonValue(json, "riskOption");
                    string isActiveStr = ExtractJsonValue(json, "isActive");
                    string ratioStr = ExtractJsonValue(json, "ratio");
                    
                    if (!string.IsNullOrEmpty(accId))
                    {
                        if (!slaveAccounts.ContainsKey(accId))
                            slaveAccounts[accId] = new SlaveConfig();
                            
                        if (!string.IsNullOrEmpty(isActiveStr))
                            slaveAccounts[accId].IsActive = isActiveStr.ToLower() == "true";
                            
                        if (!string.IsNullOrEmpty(riskOption))
                            slaveAccounts[accId].RiskOption = riskOption;
                            
                        if (!string.IsNullOrEmpty(ratioStr) && double.TryParse(ratioStr, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out double r))
                            slaveAccounts[accId].Ratio = r;
                            
                        Print($"CopyA662: [Mensaje] Configuración actualizada para {accId}. Activa: {slaveAccounts[accId].IsActive}, Riesgo: {slaveAccounts[accId].RiskOption}");
                        
                        // Refrescar UI enviando de vuelta
                        SendStateUpdate();
                    }
                }
                else if (json.Contains("FLATTEN_ACCOUNT"))
                {
                    string accId = ExtractJsonValue(json, "accountName");
                    if (!string.IsNullOrEmpty(accId))
                    {
                        Account acc = null;
                        lock (Account.All) { acc = Account.All.FirstOrDefault(a => a.Name == accId); }
                        if (acc != null)
                        {
                            foreach (Position p in acc.Positions)
                            {
                                OrderAction action = p.MarketPosition == MarketPosition.Long ? OrderAction.Sell : OrderAction.BuyToCover;
                                Order myOrder = acc.CreateOrder(p.Instrument, action, OrderType.Market, OrderEntry.Manual, TimeInForce.Day, Math.Abs(p.Quantity), 0, 0, "", "CopyA662_Flatten", DateTime.MaxValue, null);
                                acc.Submit(new[] { myOrder });
                            }
                            
                            expectedSlavePositions[accId] = 0;
                            Print($"CopyA662: [EJECT] Flattening account {accId}");
                        }
                    }
                }
            }
            catch { }
        }

        private string ExtractJsonValue(string json, string key)
        {
            string search = "\"" + key + "\":";
            int idx = json.IndexOf(search);
            if (idx == -1) return null;
            
            idx += search.Length;
            int endIdx = json.IndexOf(",", idx);
            if (endIdx == -1) endIdx = json.IndexOf("}", idx);
            if (endIdx == -1) return null;
            
            string val = json.Substring(idx, endIdx - idx).Trim().Trim('"');
            return val;
        }

        private void SendStateUpdate()
        {
            if (!isConnected || webSocket == null || webSocket.State != WebSocketState.Open) return;
            
            StringBuilder sb = new StringBuilder();
            sb.Append("{ \"type\": \"NT8_STATE\", \"payload\": { \"accounts\": [");

            bool first = true;
            lock (Account.All)
            {
                foreach (Account acc in Account.All)
                {
                    if (!first) sb.Append(",");
                    first = false;

                    string accId = acc.Name;
                    double balance = acc.Get(AccountItem.CashValue, Currency.UsDollar);
                    double pnl = acc.Get(AccountItem.RealizedProfitLoss, Currency.UsDollar);
                    double unrealized = 0;
                    try { unrealized = acc.Get(AccountItem.UnrealizedProfitLoss, Currency.UsDollar); } catch { }
                    
                    int posSize = 0;
                    double avgPrice = 0;
                    string marketPos = "FLAT";
                    try { 
                        if (acc.Positions.Count > 0) 
                        {
                            avgPrice = acc.Positions[0].AveragePrice;
                            marketPos = acc.Positions[0].MarketPosition == MarketPosition.Long ? "LONG" : "SHORT";
                            foreach (Position p in acc.Positions)
                            {
                                posSize += Math.Abs(p.Quantity);
                            }
                        }
                    } catch { }

                    bool isActive = false;
                    string riskOption = "CLONE";
                    double ratio = 1.0;

                    if (slaveAccounts.ContainsKey(accId))
                    {
                        isActive = slaveAccounts[accId].IsActive;
                        riskOption = slaveAccounts[accId].RiskOption;
                        ratio = slaveAccounts[accId].Ratio;
                    }

                    string connStatus = "DISCONNECTED";
                    try { if (acc.Connection != null && acc.Connection.Status == ConnectionStatus.Connected) connStatus = "CONNECTED"; } catch { }

                    sb.Append($"{{ \"id\": \"{accId}\", \"name\": \"{accId}\", \"balance\": {balance.ToString(System.Globalization.CultureInfo.InvariantCulture)}, \"dailyPnL\": {pnl.ToString(System.Globalization.CultureInfo.InvariantCulture)}, \"realizedPnL\": {pnl.ToString(System.Globalization.CultureInfo.InvariantCulture)}, \"unrealizedPnL\": {unrealized.ToString(System.Globalization.CultureInfo.InvariantCulture)}, \"positionSize\": {posSize}, \"averagePrice\": {avgPrice.ToString(System.Globalization.CultureInfo.InvariantCulture)}, \"marketPos\": \"{marketPos}\", \"status\": \"{connStatus}\", \"positions\": [], \"settings\": {{ \"accountId\": \"{accId}\", \"isActive\": {isActive.ToString().ToLower()}, \"riskOption\": \"{riskOption}\", \"ratio\": {ratio.ToString(System.Globalization.CultureInfo.InvariantCulture)} }} }}");
                }
            }
            sb.Append("], \"logs\": [] } }");

            SendMessage(sb.ToString());
        }

        private async void SendMessage(string message)
        {
            if (webSocket != null && webSocket.State == WebSocketState.Open)
            {
                try
                {
                    var bytes = Encoding.UTF8.GetBytes(message);
                    await webSocket.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, cts.Token);
                }
                catch { }
            }
        }

        private void DisconnectWebSocket()
        {
            isConnected = false;
            if (webSocket != null)
            {
                try { webSocket.CloseAsync(WebSocketCloseStatus.NormalClosure, string.Empty, CancellationToken.None).Wait(); } catch { }
                webSocket.Dispose();
            }
            if (cts != null) { cts.Cancel(); cts.Dispose(); }
            Print("CopyA662: [Desconectado] por finalización del indicador.");
        }

        private void OnAccountItemUpdate(object sender, AccountItemEventArgs e)
        {
            if (e.AccountItem == AccountItem.CashValue || e.AccountItem == AccountItem.RealizedProfitLoss)
            {
                SendStateUpdate();
            }
        }

        private void OnPositionUpdate(object sender, PositionEventArgs e)
        {
            if (e.Position.Account.Name == masterAccountName)
            {
                // Leer la posición neta actualizada directamente desde el evento
                int masterNetQty = e.Position.MarketPosition == MarketPosition.Long ? e.Position.Quantity : (e.Position.MarketPosition == MarketPosition.Short ? -e.Position.Quantity : 0);

                Print($"CopyA662: [Mensaje] Master Position Update: {masterNetQty} {e.Position.Instrument.MasterInstrument.Name}");
                
                foreach (var slave in slaveAccounts)
                {
                    if (!slave.Value.IsActive) continue;

                    Account slaveAcc = null;
                    lock (Account.All) { slaveAcc = Account.All.FirstOrDefault(a => a.Name == slave.Key); }
                    if (slaveAcc == null || slaveAcc.Name == masterAccountName) continue;

                    // Calcular la posición objetivo (TargetPosition)
                    int targetQty = CalculateLotSize(masterNetQty, slaveAcc.Get(AccountItem.CashValue, Currency.UsDollar), slave.Value);
                    
                    // Leer la posición actual de la cuenta esclava del broker
                    var slavePos = slaveAcc.Positions.FirstOrDefault(p => p.Instrument.FullName == e.Position.Instrument.FullName);
                    int currentSlaveNetQty = slavePos != null ? (slavePos.MarketPosition == MarketPosition.Long ? slavePos.Quantity : (slavePos.MarketPosition == MarketPosition.Short ? -slavePos.Quantity : 0)) : 0;

                    // Memoria predictiva (in-flight orders)
                    int currentExpected = expectedSlavePositions.ContainsKey(slave.Key) ? expectedSlavePositions[slave.Key] : currentSlaveNetQty;

                    // Diferencia para sincronizar
                    int diff = targetQty - currentExpected;

                    if (diff != 0)
                    {
                        OrderAction action = diff > 0 ? OrderAction.Buy : OrderAction.Sell;
                        int absDiff = Math.Abs(diff);
                        
                        // Actualizar INMEDIATAMENTE la memoria predictiva antes de que el broker confirme
                        expectedSlavePositions[slave.Key] = targetQty;
                        
                        Order myOrder = slaveAcc.CreateOrder(e.Position.Instrument, action, OrderType.Market, OrderEntry.Manual, TimeInForce.Day, absDiff, 0, 0, "", "CopyA662", DateTime.MaxValue, null);
                        slaveAcc.Submit(new[] { myOrder });
                        
                        Print($"CopyA662: [Mensaje] Synced {slaveAcc.Name}: Target={targetQty}, CurrentExpected={currentExpected}, Action={action} {absDiff}");
                    }
                }
            }
            
            // Forzar actualización al frontend tras cambio de posición
            SendStateUpdate();
        }

        private int CalculateLotSize(int masterNetQty, double balance, SlaveConfig config)
        {
            if (masterNetQty == 0) return 0;

            if (config.RiskOption == "AUTO")
            {
                double rawTargetQty = Math.Abs(masterNetQty) * config.Ratio;
                int slaveQty = (int)Math.Ceiling(rawTargetQty);
                return masterNetQty < 0 ? -slaveQty : slaveQty;
            }
            
            return masterNetQty;
        }
    }

    public class SlaveConfig
    {
        public bool IsActive { get; set; } = false;
        public string RiskOption { get; set; } = "CLONE";
        public double Ratio { get; set; } = 1.0;
    }
}
