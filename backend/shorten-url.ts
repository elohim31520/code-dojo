import express from 'express'
import { pgTable, integer, varchar, text, timestamp } from 'drizzle-orm/pg-core'
import { eq } from 'drizzle-orm'
const app = express()

const shortUrlTable = pgTable('short-url-table', {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    shortCode: varchar('short_code', { length: 62 }).notNull().unique(),
    originalUrl: text('original_url').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull()
})

const db: any = {}

function generateRandomCode(): string {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    let result = ''
    for (let i = 0; i < 6; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    return result
}

app.post('/api/shorten', async (req, res) => {
    try {
        const { originalUrl } = req.body
        if (!originalUrl) throw new Error('PARAMS_ERROR')

        try {
            new URL(originalUrl)
        } catch (_) {
            res.status(400).json({ success: false, message: '請輸入有效的網址格式' })
            return
        }

        let shortCode = ''
        let isUnique = false
        let retryCount = 0

        // 實務上會用迴圈嘗試幾次，確保產生的 code 沒有被用過
        while (!isUnique && retryCount < 3) {
            shortCode = generateRandomCode()

            const existing = db.select().from(shortUrlTable).where(eq(shortUrlTable.shortCode, shortCode))

            if (existing.length === 0) {
                isUnique = true
            }
            retryCount++
        }

        if (!isUnique) {
            throw new Error('COLLISION')
        }

        await db.insert(shortUrlTable).values({ originalUrl, shortCode })
        res.status(201).json({ sucess: true, message: '更新成功' })
    } catch (error) {
        if (error.message === 'PARAMS_ERROR') {
            // 400
        }
        if (error.message === 'COLLISION') {
            // 503?
        }

        res.status(500)
    }
})


app.get('/api/:shortCode', async (req, res): void => {
    try {
        const { shortCode } = req.params
        const [urlRecord] = await db.select().from(shortUrlTable).where(eq(shortUrlTable.shortCode, shortCode))
        if (!urlRecord) {
            res.status(404).send('<h1>抱歉，找不到該短網址或已過期</h1>')
            return
        }

        res.redirect(302, urlRecord.originalUrl)
    } catch (error) {
        res.status(500).json({ sucess: false, message: error.message })
    }
})