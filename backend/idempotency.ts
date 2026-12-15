import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { createClient } from 'redis';
import { eq } from 'drizzle-orm';
import { pgTable, integer, text, timestamp, varchar } from 'drizzle-orm/pg-core'


const db = {}

const app = express();
app.use(express.json());

const redisClient = createClient({
    url: 'redis://localhost:6379'
});

redisClient.on('error', (err) => console.error(`reis error`, err))


enum OrderStatus {
    PENDING = 'PENDING',
    PROCESSING = 'PROCESSING',
    PAID = 'PAID',
    FAILED = 'FAILED'
}

interface Order {
    id: number;
    amount: number;
    status: OrderStatus
}

interface CustomRequest extends Request {
    idempotencyKey?: string
}

const idempotencyGuard = async (req: CustomRequest, res: Response, next: NextFunction) => {
    const key = req.header('Idempotency-key')

    if (!key) res.status(400).json({ message: 'Missing Idempotency-Key header' })

    req.idempotencyKey = key;
    const redisKey = `idempotency:${key}`;
    try {
        // 搶鎖
        const lockAcquired = await redisClient.set(redisKey, 'PROCESSING', { EX: 300, NX: true }) // Only set if Not eXists (分散式鎖)

        // 狀態存在
        if (lockAcquired !== 'OK') {
            const status = await redisClient.get(redisKey)
            if (status === 'PROCESSING') {
                return res.status(409).json({ message: 'Request is being processed, please wait.' })
            }

            return res.status(200).json(JSON.parse(status || '{}'));
        }


        next()
    } catch (error) {
        return res.status(500).json({ message: 'Internal Server Error' });
    }


}


app.post('/api/checkout', idempotencyGuard, async (req: CustomRequest, res: Response) => {
    const { orderId, amount, currency } = req.body
    // 建立訂單跟webhook
    const redisKey = `idempotency:${req.idempotencyKey}`;

    try {
        // 發給第三方付款
        const paymentIntent = awaitstripe.paymentIntents.create({
            amount,
            currency: currency || 'USD',
            metadata: {
                my_order_id: orderId // 💡 關鍵：把本站的訂單 ID 綁定在金流單據上
            },
        }, {
            idempotencyKey: req.idempotencyKey
        })

        const responseData = {
            success: true,
            orderId,
            stripePaymentIntentId: paymentIntent.id,
            clientSecret: paymentIntent.client_secret, // 前端 SDK 需要這個來渲染刷卡元件
            message: 'Payment intent created successfully.'
        };

        await redisClient.set(redisKey, JSON.stringify(responseData), { EX: 24 * 60 * 60 })

        return res.status(200).json(responseData)
    } catch (error) {

        // 發生錯誤時釋放 Redis 的等冪性鎖，允許使用者重新點擊嘗試
        await redisClient.del(redisKey)
        return res.status(500).json({ message: 'Internal Server Error' });
    }
})




export const ordersTable = pgTable('orders', {
    id: varchar('id', { length: 255 }).primaryKey(),
    amount: integer('amount').notNull(),
    status: varchar('status', { length: 50 }).notNull(), // PENDING, PAID, FAILED 等
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

app.post('/api/webwook', express.raw({ type: 'application/json' }), (req, res) => {
    const webhookSecret = process.env.STRIPE_SECRET || 'your_stripe_or_ecpay_webhook_secret'
    const signature = req.header('X-Sign-Payload')

    if (!signature) {
        return res.status(400).json({ error: 'Missing signature' })
    }
    // 檢查payload 有沒有被偽造
    const computedSignature = crypto.createHmac('sha256', webhookSecret).update(req.body).digest('hex')

    if (computedSignature !== signature) {
        return res.status(401).json({ error: 'Invalid signature' });
    }

    // 解析資料
    const event = JSON.parse(req.body.toString())
    const { orderId, eventType } = event

    if (eventType === 'payment.success') {
        try {
            // 正確寫入資料庫
            await db.transaction(async (tx) => {
                const [order] = await tx.select().from(ordersTable).where(ordersTable.id, orderId).for('update')

                if (!order) {
                    throw new Error(`Order ${orderId} not found in database`)
                }
                await tx.update(ordersTable).set({
                    status: OrderStatus.PAID,
                    updatedAt: new Date()
                }).where(eq(ordersTable.id, orderId))
            })
            // redis的key要留著!!!
            // 回傳狀態給第三方
            res.status(200).json({ message: 'order完成' })

        } catch (error) {
            res.status(500).json({ message: 'DB 更新失敗' });
        }
    }
    return res.status(200).json({ received: true });
})