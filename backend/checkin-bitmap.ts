import express, { Request, Response } from 'express';
// 1. 改從 'redis' 引入 createClient
import { createClient } from 'redis';

const app = express();
app.use(express.json());

const redisClient = createClient()

redisClient.on('error', (err) => console.error(`reis error`, err))


function getTodayString(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
}

app.post('/api/checkin', async (req, res) => {
    const { userId } = req.body
    if (!userId) {
        return res.status(400).json({ sucess: false })
    }

    const today = getTodayString()
    const key = `sign:${today}`

    try {
        await redisClient.setBit(key, userId, 1)
        return res.status(201).json({
            success: true,
            message: `使用者 ${userId} 在 ${today} 打卡成功！`,
            key
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: '伺服器內部錯誤' });
    }
})

app.get('/api/checkin/status/:userId', async (req: Request, res: Response) => {
    const userId = +req.params

    if (isNaN(userId)) {
        return res.status(400).json({ error: '請提供有效的數字 User ID' });
    }

    const today = getTodayString()
    const key = `sign:${today}`

    try {
        const status = await redisClient.getBit(key, userId)

        return res.status(201).json({
            userId,
            date: today,
            hasCheckedIn: status === 1
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: '伺服器內部錯誤' });
    }
})


