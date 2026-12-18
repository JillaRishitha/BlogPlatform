function showBlogForm() {
    document.getElementById("create-blog").scrollIntoView({
        behavior: "smooth"
    });
}

// CREATE BLOG
async function addBlog() {
    const title = document.getElementById("blogTitle").value.trim();
    const content = document.getElementById("blogContent").value.trim();

    if (!title || !content) {
        alert("Please enter both blog title and content.");
        return;
    }

    try {
        const response = await fetch("/api/posts", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ title, content })
        });

        const result = await response.json();
        alert(result.message);

        if (response.ok) {
            document.getElementById("blogTitle").value = "";
            document.getElementById("blogContent").value = "";
            loadBlogs();
        }
    } catch (error) {
        alert("Unable to connect to the server.");
    }
}

// EDIT BLOG
async function editBlog(blog) {
    const newTitle = prompt("Enter new blog title:", blog.title);

    if (newTitle === null) return;

    const newContent = prompt("Enter new blog content:", blog.content);

    if (newContent === null) return;

    if (!newTitle.trim() || !newContent.trim()) {
        alert("Title and content cannot be empty.");
        return;
    }

    try {
        const response = await fetch(`/api/posts/${blog.id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                title: newTitle,
                content: newContent
            })
        });

        const result = await response.json();
        alert(result.message);

        if (response.ok) {
            loadBlogs();
        }
    } catch (error) {
        alert("Unable to update blog.");
    }
}

// DELETE BLOG
async function deleteBlog(blogId) {
    const confirmDelete = confirm(
        "Are you sure you want to delete this blog and its comments?"
    );

    if (!confirmDelete) return;

    try {
        const response = await fetch(`/api/posts/${blogId}`, {
            method: "DELETE"
        });

        const result = await response.json();
        alert(result.message);

        if (response.ok) {
            loadBlogs();
        }
    } catch (error) {
        alert("Unable to delete blog.");
    }
}

// LOAD COMMENTS
async function loadComments(postId, commentList) {
    try {
        const response = await fetch(`/api/posts/${postId}/comments`);

        if (!response.ok) {
            throw new Error("Unable to load comments");
        }

        const comments = await response.json();
        commentList.innerHTML = "";

        if (comments.length === 0) {
            commentList.textContent = "No comments yet.";
            return;
        }

        comments.forEach(comment => {
            const item = document.createElement("div");
            item.className = "comment-item";

            const author = document.createElement("strong");
            author.textContent = comment.author + ": ";

            const text = document.createElement("span");
            text.textContent = comment.comment;

            item.appendChild(author);
            item.appendChild(text);
            commentList.appendChild(item);
        });
    } catch (error) {
        commentList.textContent = "Unable to load comments.";
    }
}

// ADD COMMENT
async function addComment(postId, input, commentList) {
    const comment = input.value.trim();

    if (!comment) {
        alert("Please enter a comment.");
        return;
    }

    try {
        const response = await fetch(`/api/posts/${postId}/comments`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ comment })
        });

        const result = await response.json();
        alert(result.message);

        if (response.ok) {
            input.value = "";
            loadComments(postId, commentList);
        }
    } catch (error) {
        alert("Unable to add comment.");
    }
}

// DISPLAY ALL BLOGS
async function loadBlogs() {
    const blogList = document.getElementById("blogList");

    try {
        const response = await fetch("/api/posts");

        if (!response.ok) {
            throw new Error("Unable to load blogs");
        }

        const blogs = await response.json();
        blogList.innerHTML = "";

        if (blogs.length === 0) {
            blogList.textContent = "No blogs published yet.";
            return;
        }

        blogs.forEach(blog => {
            const card = document.createElement("div");
            card.className = "blog-card";

            const title = document.createElement("h3");
            title.textContent = blog.title;

            const content = document.createElement("p");
            content.textContent = blog.content;

            const author = document.createElement("small");
            author.textContent = "Written by: " + blog.author;

            // Edit button
            const editButton = document.createElement("button");
            editButton.textContent = "Edit Blog";
            editButton.addEventListener("click", () => {
                editBlog(blog);
            });

            // Delete button
            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete Blog";
            deleteButton.addEventListener("click", () => {
                deleteBlog(blog.id);
            });

            // Comments section
            const commentHeading = document.createElement("h4");
            commentHeading.textContent = "Comments";

            const commentList = document.createElement("div");
            commentList.className = "comment-list";

            const commentInput = document.createElement("textarea");
            commentInput.placeholder = "Write your comment...";

            const commentButton = document.createElement("button");
            commentButton.textContent = "Add Comment";

            commentButton.addEventListener("click", () => {
                addComment(blog.id, commentInput, commentList);
            });

            card.appendChild(title);
            card.appendChild(content);
            card.appendChild(author);
            card.appendChild(editButton);
            card.appendChild(deleteButton);
            card.appendChild(commentHeading);
            card.appendChild(commentList);
            card.appendChild(commentInput);
            card.appendChild(commentButton);

            blogList.appendChild(card);

            loadComments(blog.id, commentList);
        });
    } catch (error) {
        blogList.textContent = "Unable to load blogs.";
    }
}

// LOAD BLOGS WHEN PAGE OPENS
document.addEventListener("DOMContentLoaded", loadBlogs);
// LOGOUT FUNCTION
async function logout() {
    try {
        const response = await fetch("/api/logout", {
            method: "POST"
        });

        const result = await response.json();

        alert(result.message);

        if (response.ok) {
            window.location.href = "login.html";
        }

    } catch (error) {
        alert("Unable to logout. Please try again.");
    }
}