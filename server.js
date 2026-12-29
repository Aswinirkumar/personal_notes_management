const express = require("express");

const app = express();
const notesRoutes = require("./routes/notes");

app.use(express.json());
app.use("/api/notes", notesRoutes);

app.listen(3000, () => {
  console.log("server is running on port 3000");
});