import { pgTable, uuid, varchar, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
    id: uuid('id').defaultRandom().primaryKey(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    role: varchar('role', { length: 20 }).$type<'admin' | 'user' | 'manager'>().default('user').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

import { createClient } from 'redis';

const redisClient = createClient({
    url: process.env.REDIS_URL || 'redis://localhost:6373'
});

redisClient.on('error', (err) => console.error('Redis Client Error', err));

// 啟動連線
(async () => {
    await redisClient.connect();
    console.log('Redis connected successfully');
})();



const authorizeRoles = (...allowedRoles: Array<'User' | 'Admin' | 'Manager'>) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Unauthorized' })
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ message: 'Permission Denied' })

        }
        next()
    }
}

const authentication = (req, res, next) => {
    const authHeader = req.header('authorization')

    const token = authHeader && authHeader.split(' ')[1]

    if (!token) {
        return res.status(401).json({ message: 'Access Token Missing' })
    }

    try {
        const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
        req.user = decoded
        next()
    } catch (error) {
        return res.status(403).json({ message: 'Invalid or Expired Access Token' });
    }
}



// 登入成功：簽發雙 Token
const generateAndSendTokens = async (req, res, next) => {
    const user = req.user
    const payload = { userId: user.id, role: user.role };

    const accessToken = jwt.sign(payload, process.env.ACCESS_TOKEN_SECRET!, { expiresIn: '15m' });
    const refreshToken = jwt.sign(payload, process.env.REFRESH_TOKEN_SECRET!, { expiresIn: '7d' });

    const maxAge = 60 * 60 * 24 * 7
    await await redisClient.set(`refresh_token:${user.id}`, refreshToken, {
        EX: maxAge
    });

    // 將 Refresh Token 塞進安全 Cookie
    res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: maxAge
    });

    // Access Token 則由前端接走放入記憶體
    return res.json({ accessToken });
}


const handleRefreshToken = (req, res) => {
    // access token失效，用長效型的refreshToken 檢查後續命
    const refreshToken = req.cookie?.refreshToken
    if (!refreshToken) {
        if (!refreshToken) return res.status(401).json({ message: 'Refresh Token Missing' });
    }

    try {
        // 驗證
        const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET!)

        // 撈redis比對 看看還在不再
        const storedToken = redisClient.get(`refresh_token:${decoded.userId}`)

        if (storedToken !== refreshToken) {
            return res.status(403).json({ message: 'Refresh Token Missing' });
        }
        const payload = decoded
        const accessToken = jwt.sign(
            { userId: decoded.userId, role: decoded.role },
            process.env.REFRESH_TOKEN_SECRET,
            { expiresIn: '15m' }
        )

        res.status(200).json({ accessToken })
        // 續命
    } catch (error) {
        res.status(403).json({ message: 'Expired Refresh Token' })
    }
}

const handleLogout = async (req, res) => {
    // 銷毀token
    const refreshToken = req.cookie?.refreshToken

    if (!refreshToken) {
        return res.status(204)
    }

    try {
        const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET!)

        if (decoded?.userId) {
            await redisClient.del(`refresh_token:${decoded.userId}`)
        }
    } catch (error) {
    }

    res.clearCookie('refreshToken', {
        httpOnly: true,
        sameSite: 'lax',
        secure: true
    })

    return res.status(200).json({ message: 'Logged out successfully' });
}