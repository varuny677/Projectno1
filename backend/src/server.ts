import { createServer } from 'node:http'
import { config } from './config'
import { createApp } from './app'
import { seedDatabase } from './store'
import { attachVoiceWebSocketServer } from './voice/geminiBridge'

seedDatabase()

const server = createServer(createApp())
attachVoiceWebSocketServer(server)
server.listen(config.port, () => {
  console.log('project1-backend listening on port ' + config.port)
})
