import { config } from './config'
import { createApp } from './app'
import { seedDatabase } from './store'

seedDatabase()

createApp().listen(config.port, () => {
  console.log('project1-backend listening on port ' + config.port)
})
