const Sequelize = require("sequelize")
const config = require('./../config/keys').db
const sequelize = new Sequelize(
  config.name,
  config.username,
  config.password,
  {
    host: config.host,
    dialect: config.dialect,
    dialectOptions: config.dialectOptions
  }
)

const db = {}

db.Sequelize = Sequelize
db.sequelize = sequelize

db.Laporan = require("./laporan.model.js")(sequelize, Sequelize)
db.UserProfile = require("./user_profile.model.js")(sequelize, Sequelize)
db.PendingReport = require("./pending_report.model.js")(sequelize, Sequelize)
db.UserMemory = require("./user_memory.model.js")(sequelize, Sequelize)
db.ApiKey = require("./api_key.model.js")(sequelize, Sequelize)
db.Unit = require("./unit.model.js")(sequelize, Sequelize)
db.AdminLog = require("./admin_log.model.js")(sequelize, Sequelize)

module.exports = db
