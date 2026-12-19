const mysql = require("mysql2/promise");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const caCertificate = process.env.DB_CA_CERT_BASE64
    ? Buffer.from(process.env.DB_CA_CERT_BASE64, "base64").toString("utf8")
    : fs.readFileSync(path.join(__dirname, "ca.pem"), "utf8");

const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT),
    ssl: {
        ca: caCertificate
    },
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

async function testConnection() {
    try {
        const connection = await db.getConnection();
        console.log("Blog Platform Aiven MySQL Connected Successfully!");
        connection.release();
    } catch (error) {
        console.error("Database Connection Failed:", error.message);
    }
}

testConnection();

module.exports = db;