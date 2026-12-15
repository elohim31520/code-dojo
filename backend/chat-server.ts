/**
 * 1. 即時互動類：即時聊天室 / 協作式畫布 (Real-time App)
這最能考驗全端工程師對事件驅動（Event-driven）架構的掌握度。

核心技術：WebSocket (Socket.io), Node.js, React/Vue, Redis (用於多實例間的 Pub/Sub)。

面試官看重的考點：

前端：WebSocket 的連線生命週期管理（何時建立、斷線重連機制、組件銷毀時的 cleanup），以及樂觀更新 (Optimistic UI) 的實作（例如：訊息送出後不等後端回傳，前端先渲染，失敗再回滾）。

後端：房間 (Rooms/Channels) 的劃分管理、歷史訊息的分頁加載 (Pagination)。

TypeScript 亮點：如何利用 TS 定義嚴格的 WebSocket 事件與 Payload 型別（如：ServerToClientEvents），避免前後端因為事件名稱打錯而漏接資料。
 */


type WebSocketAction =
    | { type: 'JOIN_ROOM'; payload: { roomId: string; userName: string } }
    | { type: 'SEND_MESSAGE'; payload: { roomId: string; content: string } }
    | { type: 'BROADCAST_MESSAGE'; payload: { id: string; userName: string; content: string; timestamp: number } };

import { WebSocket, WebSocketServer } from "ws";

// 1. 擴充介面：加上 isAlive 用來記錄連線是否還活著
interface ExtendedWebSocket extends WebSocket {
    roomId?: string;
    userName?: string;
    isAlive?: boolean;
}

const wss = new WebSocketServer({ port: 8000 });

// 2. 定時巡邏機制：每 30 秒檢查一次所有連線
const interval = setInterval(() => {
    wss.clients.forEach((client) => {
        const extClient = client as ExtendedWebSocket; // 轉換成我們擴充的型別

        // 如果上次敲門到現在都沒回應（依舊是 false），代表他死機了，直接強制切斷
        if (extClient.isAlive === false) {
            console.log(`發現殭屍連線 (${extClient.userName || '未知用戶'})，主動清除`);
            return extClient.terminate();
        }

        // 先把狀態設為 false（留校察看），然後發送系統級 Ping
        extClient.isAlive = false;
        extClient.ping();
    });
}, 30000); // 30000 毫秒 = 30 秒

// 當伺服器關閉時，清除定時器避免記憶體洩漏
wss.on('close', () => clearInterval(interval));


wss.on('connection', (ws: ExtendedWebSocket) => {
    console.log('有新連線進入');

    // 3. 初始化連線狀態：剛連進來一定是活著的
    ws.isAlive = true;

    // 4. 監聽前端的回應：收到前端瀏覽器自動回傳的 pong，代表他還活著，把狀態蓋回 true
    ws.on('pong', () => {
        ws.isAlive = true;
    });

    ws.on('message', (rawData: Buffer) => {
        try {
            const action: WebSocketAction = JSON.parse(rawData.toString());

            if (action.type === 'JOIN_ROOM') {
                ws.roomId = action.payload.roomId;
                ws.userName = action.payload.userName;
                console.log(`${ws.userName} 加入了房間 ${ws.roomId}`);

            } else if (action.type === 'SEND_MESSAGE') {
                if (!ws.roomId || !ws.userName) return;

                const replyPayload = {
                    type: 'BROADCAST_MESSAGE',
                    payload: {
                        id: Math.random().toString(),
                        userName: ws.userName,
                        content: action.payload.content,
                        timestamp: Date.now(),
                    },
                };

                // 廣播給同房間的人
                wss.clients.forEach(client => {
                    const extClient = client as ExtendedWebSocket; // 轉成擴充型別才能讀取 roomId

                    // 這裡把【同房間】的檢查補回來了，否則 A 房間說話 B 房間也會收到喔！
                    if (extClient.readyState === WebSocket.OPEN && extClient.roomId === ws.roomId) {
                        extClient.send(JSON.stringify(replyPayload));
                    }
                });
            }
        } catch (error) {
            console.error('解析訊息失敗', error);
        }
    });

    ws.on('close', () => {
        console.log(`${ws.userName || '未知用戶'} 正常中斷連線`);
    });
});