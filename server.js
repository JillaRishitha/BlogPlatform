const express = require("express");
const session = require("express-session");
const path = require("path");
const bcrypt = require("bcryptjs");

require("dotenv").config();

const db = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

// Trust Render proxy
app.set("trust proxy", 1);

// MIDDLEWARE
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// SESSION SETTINGS
app.use(
    session({
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 24 * 60 * 60 * 1000
        }
    })
);

// SERVE FRONTEND FILES
app.use(express.static(path.join(__dirname, "public")));

// CHECK LOGIN
function requireLogin(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({
            message: "Please login first."
        });
    }
    next();
}

// HOMEPAGE
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// TEST DATABASE
app.get("/api/test-db", async (req, res) => {
    try {
        await db.query("SELECT 1");

        res.json({
            success: true,
            message: "Database connected successfully!"
        });
    } catch (error) {
        console.error("Database Error:", error.message);

        res.status(500).json({
            success: false,
            message: "Database connection failed."
        });
    }
});

// USER REGISTRATION
app.post("/api/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "Please fill all fields."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters."
            });
        }

        const [existingUser] = await db.execute(
            "SELECT id FROM users WHERE email = ?",
            [email.trim()]
        );

        if (existingUser.length > 0) {
            return res.status(409).json({
                message: "Email is already registered."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await db.execute(
            "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
            [name.trim(), email.trim(), hashedPassword]
        );

        res.status(201).json({
            message: "Registration successful! Please login."
        });

    } catch (error) {
        console.error("Registration Error:", error.message);

        res.status(500).json({
            message: "Registration failed. Please try again."
        });
    }
});

// USER LOGIN
app.post("/api/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Please enter email and password."
            });
        }

        const [users] = await db.execute(
            "SELECT * FROM users WHERE email = ?",
            [email.trim()]
        );

        if (users.length === 0) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const user = users[0];

        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        req.session.userId = user.id;
        req.session.userName = user.name;

        res.json({
            message: "Login successful! Welcome " + user.name
        });

    } catch (error) {
        console.error("Login Error:", error.message);

        res.status(500).json({
            message: "Login failed. Please try again."
        });
    }
});

// CREATE BLOG
app.post("/api/posts", requireLogin, async (req, res) => {
    try {
        const { title, content } = req.body;

        if (
            !title || !content ||
            !title.trim() || !content.trim()
        ) {
            return res.status(400).json({
                message: "Please enter blog title and content."
            });
        }

        await db.execute(
            "INSERT INTO posts (user_id, title, content) VALUES (?, ?, ?)",
            [req.session.userId, title.trim(), content.trim()]
        );

        res.status(201).json({
            message: "Blog published successfully!"
        });

    } catch (error) {
        console.error("Create Blog Error:", error.message);

        res.status(500).json({
            message: "Unable to publish blog."
        });
    }
});

// DISPLAY BLOGS
app.get("/api/posts", async (req, res) => {
    try {
        const [posts] = await db.execute(`
            SELECT
                posts.id,
                posts.title,
                posts.content,
                posts.created_at,
                users.name AS author
            FROM posts
            JOIN users ON posts.user_id = users.id
            ORDER BY posts.created_at DESC
        `);

        res.json(posts);

    } catch (error) {
        console.error("Display Blogs Error:", error.message);

        res.status(500).json({
            message: "Unable to load blogs."
        });
    }
});

// EDIT BLOG
app.put("/api/posts/:id", requireLogin, async (req, res) => {
    try {
        const postId = Number(req.params.id);
        const { title, content } = req.body;

        if (!Number.isInteger(postId) || postId <= 0) {
            return res.status(400).json({
                message: "Invalid blog ID."
            });
        }

        if (!title?.trim() || !content?.trim()) {
            return res.status(400).json({
                message: "Please enter a valid title and content."
            });
        }

        const [result] = await db.execute(
            `UPDATE posts
             SET title = ?, content = ?
             WHERE id = ? AND user_id = ?`,
            [
                title.trim(),
                content.trim(),
                postId,
                req.session.userId
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Blog not found or you cannot edit this blog."
            });
        }

        res.json({
            message: "Blog updated successfully!"
        });

    } catch (error) {
        console.error("Edit Blog Error:", error.message);

        res.status(500).json({
            message: "Unable to update blog."
        });
    }
});

// DELETE BLOG AND COMMENTS
app.delete("/api/posts/:id", requireLogin, async (req, res) => {
    let connection;

    try {
        const postId = Number(req.params.id);

        if (!Number.isInteger(postId) || postId <= 0) {
            return res.status(400).json({
                message: "Invalid blog ID."
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        const [posts] = await connection.execute(
            "SELECT id FROM posts WHERE id = ? AND user_id = ?",
            [postId, req.session.userId]
        );

        if (posts.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                message: "Blog not found or you cannot delete this blog."
            });
        }

        await connection.execute(
            "DELETE FROM comments WHERE post_id = ?",
            [postId]
        );

        await connection.execute(
            "DELETE FROM posts WHERE id = ? AND user_id = ?",
            [postId, req.session.userId]
        );

        await connection.commit();

        res.json({
            message: "Blog and its comments deleted successfully!"
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.error("Delete Blog Error:", error.message);

        res.status(500).json({
            message: "Unable to delete blog."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
});

// ADD COMMENT
app.post("/api/posts/:postId/comments", requireLogin, async (req, res) => {
    try {
        const postId = Number(req.params.postId);
        const { comment } = req.body;

        if (
            !Number.isInteger(postId) ||
            postId <= 0 ||
            typeof comment !== "string" ||
            !comment.trim()
        ) {
            return res.status(400).json({
                message: "Please enter a valid comment."
            });
        }

        const [posts] = await db.execute(
            "SELECT id FROM posts WHERE id = ?",
            [postId]
        );

        if (posts.length === 0) {
            return res.status(404).json({
                message: "Blog post not found."
            });
        }

        await db.execute(
            "INSERT INTO comments (post_id, user_id, comment) VALUES (?, ?, ?)",
            [postId, req.session.userId, comment.trim()]
        );

        res.status(201).json({
            message: "Comment added successfully!"
        });

    } catch (error) {
        console.error("Add Comment Error:", error.message);

        res.status(500).json({
            message: "Unable to add comment."
        });
    }
});

// DISPLAY COMMENTS
app.get("/api/posts/:postId/comments", async (req, res) => {
    try {
        const postId = Number(req.params.postId);

        if (!Number.isInteger(postId) || postId <= 0) {
            return res.status(400).json({
                message: "Invalid blog ID."
            });
        }

        const [comments] = await db.execute(
            `SELECT
                comments.id,
                comments.comment,
                comments.created_at,
                users.name AS author
             FROM comments
             JOIN users ON comments.user_id = users.id
             WHERE comments.post_id = ?
             ORDER BY comments.created_at ASC`,
            [postId]
        );

        res.json(comments);

    } catch (error) {
        console.error("Display Comments Error:", error.message);

        res.status(500).json({
            message: "Unable to load comments."
        });
    }
});

// LOGOUT
app.post("/api/logout", (req, res) => {
    console.log("Logout button request received");

    if (!req.session) {
        return res.status(200).json({
            message: "Already logged out."
        });
    }

    req.session.destroy((error) => {
        if (error) {
            console.error("Logout Error:", error);

            return res.status(500).json({
                message: "Unable to logout."
            });
        }

        res.clearCookie("connect.sid");

        return res.json({
            message: "Logged out successfully!"
        });
    });
});

// START SERVER
app.listen(PORT, () => {
    console.log(`Blog Platform server running on port ${PORT}`);
});