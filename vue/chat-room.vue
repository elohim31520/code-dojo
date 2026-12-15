<script setup lang="ts">
import { ref, onMounted, onUnmounted, shallowRef } from 'vue'

type WebSocketAction =
	| { type: 'JOIN_ROOM'; payload: { roomId: string; userName: string } }
	| { type: 'SEND_MESSAGE'; payload: { roomId: string; content: string } }
	| { type: 'BROADCAST_MESSAGE'; payload: { id: string; userName: string; content: string; timestamp: number } }

// 定義元件的 Props
const props = defineProps<{
	roomId: string
	userName: string
}>()

// 響應式資料：聊天訊息列表
const messages = ref<any[]>([])
const inputText = ref('')

// 關鍵優化：使用 shallowRef 儲存 WebSocket 實例
// 因為我們只需要引用這個物件，不需要 Vue 去深度追蹤 WebSocket 內部的數百個原生屬性，這樣效能更好
const ws = shallowRef<WebSocket | null>(null)

onMounted(() => {
	// 1. 組件掛載時，建立原生連線
	const socket = new WebSocket('ws://localhost:3000')
	ws.current = socket // 這裡用 ws.value 也可以，視你如何宣告

	// 2. 連線成功，發送加入房間訊號
	socket.onopen = () => {
		const joinAction: WebSocketAction = {
			type: 'JOIN_ROOM',
			payload: { roomId: props.roomId, userName: props.userName },
		}
		socket.send(JSON.stringify(joinAction))
	}

	// 3. 監聽後端廣播的訊息
	socket.onmessage = (event) => {
		try {
			const action: WebSocketAction = JSON.parse(event.data)
			if (action.type === 'BROADCAST_MESSAGE') {
				// Vue 的響應式非常直覺，直接 push 畫面就會更新
				messages.value.push(action.payload)
			}
		} catch (err) {
			console.error('解析訊息失敗', err)
		}
	}

	// 把變數存進 shallowRef 供其他 function 使用
	ws.value = socket
})

// 4. 重要：組件銷毀時（例如使用者切換頁面），必須斷開連線！
onUnmounted(() => {
	if (ws.value) {
		ws.value.close()
	}
})

// 發送訊息的 function
const handleSend = () => {
	if (!inputText.value.trim()) return

	if (ws.value && ws.value.readyState === WebSocket.OPEN) {
		const sendAction: WebSocketAction = {
			type: 'SEND_MESSAGE',
			payload: { roomId: props.roomId, content: inputText.value },
		}

		ws.value.send(JSON.stringify(sendAction))
		inputText.value = '' // 清空輸入框
	}
}
</script>

<template>
	<div class="chat-container">
		<h3>房間: {{ roomId }} (使用者: {{ userName }})</h3>

		<div class="message-box">
			<div v-for="msg in messages" :key="msg.id" class="message-item">
				<strong>{{ msg.userName }}:</strong> {{ msg.content }}
			</div>
		</div>

		<div class="input-area">
			<input v-model="inputText" @keyup.enter="handleSend" placeholder="請輸入訊息..." />
			<button @click="handleSend">傳送</button>
		</div>
	</div>
</template>

<style scoped>
/* 你的 CSS 樣式 */
</style>
