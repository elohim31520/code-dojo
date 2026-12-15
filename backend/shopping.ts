import express from 'express'
const app = express()

import { pgTable, integer, text, timestamp, varchar } from 'drizzle-orm/pg-core'
import { eq } from 'drizzle-orm'


export const productsTable = pgTable('products', {
    id: integer('id').notNull().generatedAlwaysAsIdentity(),
    name: varchar('name', { length: 16 }).notNull(),
    description: text('description'),
    stock: integer('stock').notNull().default(0),

})

const db: any = {}

app.post('/', async (req, res) => {
    try {
        const { quantity, productId } = req.body
        await db.transaction(async (tx) => {
            const [product] = tx.select().from(productsTable).where(eq(productsTable.id, productId))
            if (product.stock < quantity) {
                throw new Error('INSUFFICIENT')
            }

            if (!product) {
                throw new Error('PRODUCT_NOT_FOUND')
            }

            tx.update(productsTable).set({
                stock: product.stock - quantity
            }).where(eq(product.id, productId))

            return res.status(200).json({ sucess: true, message: '購買成功' })
        })
    } catch (error) {
        if (error.message === 'INSUFFICIENT') {
            res.status(400).json({ sucess: false, message: '庫存不足' })
        }
    }
})


app.listen(3000, () => {

})