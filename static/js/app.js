
// ==================================================
// AI RECRUITER COPILOT - FRONTEND JAVASCRIPT
// ==================================================

// DOM helper
const $ = (id) => document.getElementById(id);

// ==================================================
// GLOBAL STATE
// ==================================================

let selectedResumes = [];

// Stores candidate IDs from the MOST RECENT upload batch.
let uploadedCandidateIds = [];

// Chat session
let sessionId = crypto.randomUUID();
let chatHistory = [];


// ==================================================
// RESUME UPLOAD ELEMENTS
// ==================================================

const addResumeBtn = $("addResumeBtn");
const resumeInput = $("resumes");
const selectedFilesContainer = $("selectedFiles");
const uploadBtn = $("uploadBtn");


// ==================================================
// OPEN FILE PICKER
// ==================================================

addResumeBtn.addEventListener("click", () => {
    resumeInput.click();
});


// ==================================================
// HANDLE FILE SELECTION
// ==================================================

resumeInput.addEventListener("change", (event) => {

    const files = Array.from(event.target.files);

    files.forEach((file) => {

        const extension = file.name.split(".").pop().toLowerCase();

        if (!["pdf", "docx"].includes(extension)) {
            $("uploadStatus").textContent =
                `${file.name}: Only PDF and DOCX files are supported.`;
            return;
        }

        // Avoid adding the same selected file twice.
        const alreadyExists = selectedResumes.some(
            existing =>
                existing.name === file.name &&
                existing.size === file.size &&
                existing.lastModified === file.lastModified
        );

        if (!alreadyExists) {
            selectedResumes.push(file);
        }
    });

    renderSelectedFiles();

    // Reset input so the same file can be selected again.
    resumeInput.value = "";
});


// ==================================================
// DISPLAY SELECTED FILES
// ==================================================

function renderSelectedFiles() {

    selectedFilesContainer.innerHTML = "";

    if (selectedResumes.length === 0) {

        selectedFilesContainer.innerHTML = `
            <p class="empty-upload">
                No resumes selected yet.
            </p>
        `;

    } else {

        selectedResumes.forEach((file, index) => {

            const fileItem = document.createElement("div");

            fileItem.className = "file-item";

            fileItem.innerHTML = `
                <div class="file-details">

                    <div class="file-icon">
                        PDF
                    </div>

                    <div class="file-info">

                        <div class="file-name"></div>

                        <div class="file-size">
                            ${formatFileSize(file.size)}
                        </div>

                    </div>

                </div>

                <button
                    class="remove-file"
                    type="button"
                    title="Remove file"
                >
                    ×
                </button>
            `;

            fileItem.querySelector(".file-name").textContent =
                file.name;

            fileItem.querySelector(".file-icon").textContent =
                file.name.toLowerCase().endsWith(".docx")
                    ? "DOCX"
                    : "PDF";

            fileItem.querySelector(".remove-file").addEventListener(
                "click",
                () => {

                    selectedResumes.splice(index, 1);

                    renderSelectedFiles();
                }
            );

            selectedFilesContainer.appendChild(fileItem);
        });
    }

    // Update selected file count.
    const countElement = $("fileCount");

    if (countElement) {
        countElement.textContent =
            `${selectedResumes.length} file(s) selected`;
    }

    uploadBtn.disabled = selectedResumes.length === 0;
}


// ==================================================
// FILE SIZE FORMATTER
// ==================================================

function formatFileSize(bytes) {

    if (bytes < 1024) {
        return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}


// ==================================================
// UPLOAD AND INDEX RESUMES
// ==================================================

uploadBtn.addEventListener("click", async () => {

    if (selectedResumes.length === 0) {
        return;
    }

    const formData = new FormData();

    selectedResumes.forEach((file) => {
        formData.append("resumes", file);
    });

    uploadBtn.disabled = true;
    addResumeBtn.disabled = true;

    $("uploadStatus").textContent =
        `Uploading and indexing ${selectedResumes.length} resume(s)...`;

    try {

        const response = await fetch("/api/ingest/", {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error ||
                data.detail ||
                "Resume upload failed."
            );
        }

        // Get candidate IDs returned by Django.
        const newCandidateIds = (data.candidates || [])
            .map(candidate => candidate.candidate_id)
            .filter(Boolean);

        if (newCandidateIds.length === 0) {
            throw new Error(
                "Upload succeeded, but no candidate IDs were returned."
            );
        }

        // IMPORTANT:
        // Replace the active shortlist with this new upload batch.
        uploadedCandidateIds = newCandidateIds;

        chatHistory = [];
        sessionId = crypto.randomUUID();

        if ($("chatLog")) {
            $("chatLog").innerHTML = "";
        }

        const uploadedCount = data.ingested ?? newCandidateIds.length;

        $("uploadStatus").textContent =
            `Successfully processed ${uploadedCount} resume(s). ` +
            `You can now search these candidates.`;

        // Clear current file selection.
        selectedResumes = [];

        renderSelectedFiles();

        // Clear previous candidate results.
        $("results").innerHTML = "";

    } catch (error) {

        $("uploadStatus").textContent =
            `Error: ${error.message}`;

    } finally {

        uploadBtn.disabled = selectedResumes.length === 0;
        addResumeBtn.disabled = false;
    }
});


// ==================================================
// CANDIDATE SEARCH
// ==================================================

$("searchBtn").addEventListener("click", async () => {

    const jobDescription = $("jd").value.trim();

    const minimumExperience = $("minExp").value;

    if (!jobDescription) {

        $("results").textContent =
            "Please enter a job description.";

        return;
    }

    // Do not search the entire Qdrant collection.
    if (uploadedCandidateIds.length === 0) {

        $("results").textContent =
            "Please upload resumes before searching.";

        return;
    }

    $("searchBtn").disabled = true;

    $("results").textContent =
        "Finding matching candidates...";

    try {

        const response = await fetch("/api/search/", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                job_description: jobDescription,

                minimum_experience: minimumExperience
                    ? Number(minimumExperience)
                    : null,

                // Restrict search to the latest upload batch.
                candidate_ids: uploadedCandidateIds

            })
        });

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.error ||
                data.detail ||
                "Candidate search failed."
            );
        }

        displayCandidates(data.results || []);

    } catch (error) {

        $("results").textContent =
            `Error: ${error.message}`;

    } finally {

        $("searchBtn").disabled = false;
    }
});


// ==================================================
// FORMAT MATCHING EVIDENCE
// ==================================================

function formatEvidence(items) {

    if (!items) {
        return "No information provided.";
    }

    if (typeof items === "string") {
        return items;
    }

    if (!Array.isArray(items)) {
        items = [items];
    }

    return items.map((item) => {

        if (typeof item === "string") {
            return item;
        }

        if (typeof item === "object" && item !== null) {

            return Object.entries(item)
                .map(([key, value]) => {

                    const label = key
                        .replace(/_/g, " ")
                        .replace(/\b\w/g, char => char.toUpperCase());

                    const formattedValue =
                        Array.isArray(value)
                            ? value.join(", ")
                            : value ?? "N/A";

                    return `${label}: ${formattedValue}`;
                })
                .join(" | ");
        }

        return String(item);

    }).join("\n");
}


// ==================================================
// DISPLAY CANDIDATE RESULTS
// ==================================================

function displayCandidates(candidates) {

    const resultsContainer = $("results");
    resultsContainer.innerHTML = "";

    if (!candidates || candidates.length === 0) {
        resultsContainer.textContent = "No matching candidates found.";
        return;
    }

    candidates.forEach((candidate, index) => {

        const card = document.createElement("div");
        card.className = "card";

        const score = Number(candidate.match_score || 0);
        const name = candidate.candidate_name || "Unknown Candidate";
        const filename = candidate.filename || "Filename unavailable";
        const verdict = candidate.verdict || "No verdict provided.";

        const evidence = formatEvidence(candidate.matching_evidence);
        const gaps = formatEvidence(candidate.gaps_or_unverified);

        card.innerHTML = `
            <div class="candidate-header">

                <div class="candidate-info">
                    <h3 class="candidate-name"></h3>
                    <p class="candidate-filename"></p>
                </div>

                <div class="score">
                    ${score}/100
                </div>

            </div>

            <div class="candidate-verdict"></div>

            <div class="candidate-section">
                <h4>Matching Evidence</h4>
                <p class="candidate-evidence"></p>
            </div>

            <div class="candidate-section">
                <h4>Gaps / Unverified Requirements</h4>
                <p class="candidate-gaps"></p>
            </div>
        `;

        card.querySelector(".candidate-name").textContent =
            `${index + 1}. ${name}`;

        card.querySelector(".candidate-filename").textContent =
            `Resume: ${filename}`;

        card.querySelector(".candidate-verdict").textContent =
            verdict;

        card.querySelector(".candidate-evidence").textContent =
            evidence;

        card.querySelector(".candidate-gaps").textContent =
            gaps;

        resultsContainer.appendChild(card);
    });
}


// ==================================================
// CHATBOT - ADD MESSAGE
// ==================================================

function addBubble(role, message) {

    const chatLog = $("chatLog");

    const bubble = document.createElement("div");

    bubble.className = `bubble ${role}`;

    bubble.textContent = message;

    chatLog.appendChild(bubble);

    chatLog.scrollTop = chatLog.scrollHeight;

    return bubble;
}

function cleanChatResponse(text) {
    return text
        .replace(/\*\*(.*?)\*\*/g, "$1")
        .replace(/\*(.*?)\*/g, "$1")
        .replace(/^#{1,6}\s*/gm, "")
        .replace(/^---+\s*$/gm, "")
        .replace(/`{1,3}/g, "")
        .trim();
}

// ==================================================
// CHATBOT - STREAM RESPONSE
// ==================================================

$("chatBtn").addEventListener("click", async () => {

    const questionInput = $("question");

    const question = questionInput.value.trim();

    if (!question) {
        return;
    }

    if (!uploadedCandidateIds || uploadedCandidateIds.length === 0) {
    addBubble(
        "assistant",
        "Please upload at least one resume before asking questions."
    );
    return;
}

    const chatBtn = $("chatBtn");

    chatBtn.disabled = true;

    questionInput.value = "";

    // Display user message.
    addBubble("user", question);

    // Create assistant response bubble.
    const assistantBubble = addBubble("assistant", "");

    try {

        const response = await fetch("/api/chat/", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                question: question,

                session_id: sessionId,

                history: chatHistory,

                candidate_ids: uploadedCandidateIds

            })
        });

        if (!response.ok) {

            const errorData = await response.json();

            throw new Error(
                errorData.error ||
                "Chat request failed."
            );
        }

        if (!response.body) {
            throw new Error("Streaming response is unavailable.");
        }

        const reader = response.body.getReader();

        const decoder = new TextDecoder();

        let buffer = "";

        let assistantMessage = "";

        while (true) {

            const { value, done } = await reader.read();

            if (done) {
                break;
            }

            buffer += decoder.decode(value, {
                stream: true
            });

            const events = buffer.split("\n\n");

            buffer = events.pop() || "";

            for (const event of events) {

                const lines = event.split("\n");

                for (const line of lines) {

                    if (!line.startsWith("data:")) {
                        continue;
                    }

                    const rawData = line.slice(5).trim();

                    if (!rawData || rawData === "[DONE]") {
                        continue;
                    }

                    try {

                        const payload = JSON.parse(rawData);

                        if (payload.token) {

                            assistantMessage += payload.token;

                            assistantBubble.textContent = cleanChatResponse(assistantMessage);

                            $("chatLog").scrollTop =
                                $("chatLog").scrollHeight;
                        }

                        if (payload.error) {
                            throw new Error(payload.error);
                        }

                    } catch (parseError) {

                        if (parseError instanceof SyntaxError) {
                            console.warn(
                                "Could not parse chat event:",
                                rawData
                            );
                        } else {
                            throw parseError;
                        }
                    }
                }
            }
        }

        // Process any remaining buffered event.
        if (buffer.trim()) {

            const remainingLines = buffer.split("\n");

            for (const line of remainingLines) {

                if (!line.startsWith("data:")) {
                    continue;
                }

                const rawData = line.slice(5).trim();

                if (!rawData || rawData === "[DONE]") {
                    continue;
                }

                try {

                    const payload = JSON.parse(rawData);

                    if (payload.token) {
                        assistantMessage += payload.token;
                    }

                    if (payload.error) {
                        throw new Error(payload.error);
                    }

                } catch (parseError) {

                    if (parseError instanceof SyntaxError) {
                        console.warn(
                            "Could not parse final chat event:",
                            rawData
                        );
                    } else {
                        throw parseError;
                    }
                }
            }
        }

        assistantBubble.textContent =
            cleanChatResponse(assistantMessage) || "No response received.";

        // Store conversation history.
        chatHistory.push(
            {
                role: "user",
                content: question
            },
            {
                role: "assistant",
                content: assistantMessage
            }
        );

    } catch (error) {

        assistantBubble.textContent =
            `Error: ${error.message}`;

    } finally {

        chatBtn.disabled = false;

        questionInput.focus();
    }
});


// ==================================================
// INITIALIZE APPLICATION
// ==================================================

renderSelectedFiles();