

const express = require("express");
const router = express.Router();
const fs = require("fs");
const path = require("path");

const filePath = path.join(__dirname, "../data/index.json");
const notesFolderPath = path.join(__dirname, "../data/notes");


// GET all notes
router.get('/', (req, res) => {

    fs.readFile(filePath, 'utf8', (err, data) => {

        if (err) {
            return res.status(500).send('Error reading file');
        }

        let notes;

        try {
            notes = JSON.parse(data);
        } catch (error) {
            return res.status(500).send('Invalid JSON data');
        }

        let count = 0;
        let responseSent = false;

        if (notes.length === 0) {
            return res.send([]);
        }

        notes.forEach((note) => {

            const contentFilePath = path.join(notesFolderPath, note.contentFile);

            fs.readFile(contentFilePath, 'utf8', (err, contentData) => {

                if (responseSent) {
                    return;
                }

                if (err) {
                    responseSent = true;
                    return res.status(500).send('Error reading content file');
                }

                try {
                    const content = JSON.parse(contentData);
                    note.description = content.description;
                    note.content = content.description;
                    count++;

                    if (count === notes.length) {
                        responseSent = true;
                        res.send(notes);
                    }
                } catch (error) {
                    responseSent = true;
                    return res.status(500).send('Invalid content file');
                }
            });
        });
    });
});


// GET search notes
router.get('/search', (req, res) => {

    const search = (req.query.q || '').toLowerCase();

    fs.readFile(filePath, 'utf8', (err, data) => {

        if (err) {
            return res.status(500).send('Error reading file');
        }

        let notes;

        try {
            notes = JSON.parse(data);
        } catch (error) {
            return res.status(500).send('Invalid JSON data');
        }

        let count = 0;
        let responseSent = false;

        if (notes.length === 0) {
            return res.send([]);
        }

        notes.forEach((note) => {

            const contentFilePath = path.join(notesFolderPath, note.contentFile);

            fs.readFile(contentFilePath, 'utf8', (err, contentData) => {

                if (responseSent) {
                    return;
                }

                if (err) {
                    responseSent = true;
                    return res.status(500).send('Error reading content file');
                }

                try {
                    const content = JSON.parse(contentData);
                    note.description = content.description;
                    note.content = content.description;
                    count++;

                    if (count === notes.length) {

                        const result = notes.filter((item) =>
                            item.title.toLowerCase().includes(search) ||
                            item.description.toLowerCase().includes(search) ||
                            item.tags.some(tag => tag.toLowerCase().includes(search))
                        );

                        responseSent = true;
                        res.send(result);
                    }
                } catch (error) {
                    responseSent = true;
                    return res.status(500).send('Invalid content file');
                }
            });
        });
    });
});


// GET one note by ID
router.get('/:id', (req, res) => {

    fs.readFile(filePath, 'utf8', (err, data) => {

        if (err) {
            return res.status(500).send('Error reading file');
        }

        let notes;

        try {
            notes = JSON.parse(data);
        } catch (error) {
            return res.status(500).send('Invalid JSON data');
        }

        const result = notes.find((item) => item.id == req.params.id);

        if (!result) {
            return res.status(404).send('No note found');
        }

        const contentFilePath = path.join(notesFolderPath, result.contentFile);

        fs.readFile(contentFilePath, 'utf8', (err, contentData) => {

            if (err) {
                return res.status(500).send('Error reading content file');
            }

            try {
                const content = JSON.parse(contentData);

                result.description = content.description;
                result.content = content.description;
                res.send(result);

            } catch (error) {
                res.status(500).send('Invalid content file');
            }
        });
    });
});


// POST create a note
router.post('/', (req, res) => {

    const addedNote = req.body;
    const noteContent = addedNote && addedNote.content !== undefined
        ? addedNote.content
        : addedNote && addedNote.description;

    if (!addedNote || typeof addedNote !== 'object' || Array.isArray(addedNote)) {
        return res.status(400).send('Invalid note data');
    }

    if (typeof addedNote.title !== 'string' || addedNote.title.trim() === '' ||
        typeof noteContent !== 'string' || noteContent.trim() === '') {
        return res.status(400).send('Title and content are required');
    }

    if (addedNote.title.trim().length > 100) {
        return res.status(400).send('Title cannot exceed 100 characters');
    }

    if (addedNote.tags !== undefined &&
        (!Array.isArray(addedNote.tags) || addedNote.tags.length > 5 ||
        !addedNote.tags.every(tag => typeof tag === 'string'))) {
        return res.status(400).send('Maximum 5 valid tags are allowed');
    }

    fs.readFile(filePath, 'utf8', (err, data) => {

        if (err) {
            return res.status(500).send('Error reading file');
        }

        let notes;

        try {
            notes = JSON.parse(data);
        } catch (error) {
            return res.status(500).send('Invalid JSON data');
        }

        const duplicate = notes.find(
            (note) => note.title.toLowerCase() === addedNote.title.trim().toLowerCase()
        );

        if (duplicate) {
            return res.status(409).send('Note with this title already exists');
        }

        const id = notes.length > 0 ?
            Math.max(...notes.map(note => note.id)) + 1 : 1;

        const contentFile = `note${id}.json`;
        const contentFilePath = path.join(notesFolderPath, contentFile);

        const newNote = {
            id: id,
            title: addedNote.title.trim(),
            description: noteContent.trim(),
            contentFile: contentFile,
            tags: addedNote.tags || [],
            isPinned: false,
            isArchived: false
        };

        const content = {
            description: noteContent.trim()
        };

        fs.writeFile(contentFilePath, JSON.stringify(content, null, 2), (err) => {

            if (err) {
                return res.status(500).send('Error saving content file');
            }

            notes.push(newNote);

            fs.writeFile(filePath, JSON.stringify(notes, null, 2), (err) => {

                if (err) {
                    return fs.unlink(contentFilePath, () => {
                        res.status(500).send('Error saving note');
                    });
                }

                res.status(201).send({
                    ...newNote,
                    description: content.description,
                    content: content.description
                });
            });
        });
    });
});


// PUT update a note
router.put('/:id', (req, res) => {

    const ind = req.params.id;
    const updatedNote = req.body;
    const noteContent = updatedNote && updatedNote.content !== undefined
        ? updatedNote.content
        : updatedNote && updatedNote.description;

    if (!updatedNote || typeof updatedNote !== 'object' || Array.isArray(updatedNote)) {
        return res.status(400).send('Invalid note data');
    }

    if (typeof updatedNote.title !== 'string' || updatedNote.title.trim() === '' ||
        typeof noteContent !== 'string' || noteContent.trim() === '') {
        return res.status(400).send('Title and content are required');
    }

    if (updatedNote.title.trim().length > 100) {
        return res.status(400).send('Title cannot exceed 100 characters');
    }

    if (!Array.isArray(updatedNote.tags) || updatedNote.tags.length > 5 ||
        !updatedNote.tags.every(tag => typeof tag === 'string')) {
        return res.status(400).send('Maximum 5 valid tags are allowed');
    }

    fs.readFile(filePath, 'utf8', (err, data) => {

        if (err) {
            return res.status(500).send('Error reading file');
        }

        let notes;

        try {
            notes = JSON.parse(data);
        } catch (error) {
            return res.status(500).send('Invalid JSON data');
        }

        const index = notes.findIndex((item) => item.id == ind);

        if (index === -1) {
            return res.status(404).send('No note found to update');
        }

        const duplicate = notes.find(
            (note) => note.title.toLowerCase() === updatedNote.title.trim().toLowerCase()
            && note.id != ind
        );

        if (duplicate) {
            return res.status(409).send('Note with this title already exists');
        }

        const contentFilePath = path.join(notesFolderPath, notes[index].contentFile);

        const content = {
            description: noteContent.trim()
        };

        notes[index].title = updatedNote.title.trim();
        notes[index].description = content.description;
        notes[index].tags = updatedNote.tags;

        fs.writeFile(contentFilePath, JSON.stringify(content, null, 2), (err) => {

            if (err) {
                return res.status(500).send('Error updating content file');
            }

            fs.writeFile(filePath, JSON.stringify(notes, null, 2), (err) => {

                if (err) {
                    return res.status(500).send('Error updating note');
                }

                res.send({
                    ...notes[index],
                    description: content.description,
                    content: content.description
                });
            });
        });
    });
});


// DELETE a note
router.delete('/:id', (req, res) => {

    fs.readFile(filePath, 'utf8', (err, data) => {

        if (err) {
            return res.status(500).send('Error reading file');
        }

        let notes;

        try {
            notes = JSON.parse(data);
        } catch (error) {
            return res.status(500).send('Invalid JSON data');
        }

        const index = notes.findIndex((item) => item.id == req.params.id);

        if (index === -1) {
            return res.status(404).send('No note found to delete');
        }

        const contentFilePath = path.join(notesFolderPath, notes[index].contentFile);

        fs.unlink(contentFilePath, (err) => {

            if (err) {
                return res.status(500).send('Error deleting content file');
            }

            const updatedNotes = notes.filter((item) => item.id != req.params.id);

            fs.writeFile(filePath, JSON.stringify(updatedNotes, null, 2), (err) => {

                if (err) {
                    return res.status(500).send('Error deleting note');
                }

                res.send('Note deleted successfully');
            });
        });
    });
});


module.exports = router;
