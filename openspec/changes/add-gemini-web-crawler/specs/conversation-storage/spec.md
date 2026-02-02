# Conversation Storage Capability

## ADDED Requirements

### Requirement: Local JSON-based Conversation Storage
The system SHALL store conversations in JSON files on the local file system for persistence and backup.

#### Scenario: Create conversation storage
- **WHEN** application initializes
- **THEN** the system creates `data/conversations/` directory if missing
- **AND** the directory is readable and writable
- **AND** the system logs: "Conversations directory ready"

#### Scenario: Save new conversation
- **WHEN** a conversation is created or messages are added
- **THEN** the system generates a unique conversation ID (conv_xxxxx)
- **AND** the conversation is saved to `data/conversations/{id}.json`
- **AND** file contains: id, title, createdAt, updatedAt, model, messages
- **AND** the file is human-readable JSON with pretty-printing

#### Scenario: Conversation file format
- **WHEN** saving a conversation file
- **THEN** the JSON structure is:
```json
{
  "id": "conv_abc123",
  "title": "Conversation title",
  "createdAt": "2026-02-02T10:00:00Z",
  "updatedAt": "2026-02-02T10:30:00Z",
  "model": "gemini-2.0-flash-exp",
  "messages": [...]
}
```

#### Scenario: Message object format
- **WHEN** storing messages
- **THEN** each message object contains:
  - role: "user" or "model"
  - parts: array of message parts
  - timestamp: ISO 8601 timestamp
- **AND** parts can contain: { text: "..." } or { inline_data: { mime_type: "...", data: "..." } }

#### Scenario: Update existing conversation
- **WHEN** a new message is added to conversation
- **THEN** the file is read, updated, and written back
- **AND** updatedAt timestamp is refreshed
- **AND** message array is appended with new message
- **AND** all previous messages are preserved

#### Scenario: Overwrite on save
- **WHEN** conversation file is saved
- **THEN** the existing file is replaced with new content
- **AND** atomic write operations ensure data integrity
- **AND** no temporary files are left behind

### Requirement: Conversation Retrieval
The system SHALL load conversations from storage and provide access to conversation data.

#### Scenario: Load all conversations
- **WHEN** user requests list of conversations
- **THEN** the system scans `data/conversations/` directory
- **AND** all .json files are loaded
- **AND** a list of conversations is returned with id, title, createdAt

#### Scenario: Load specific conversation
- **WHEN** user requests conversation by ID
- **THEN** the system loads `data/conversations/{id}.json`
- **AND** all messages and metadata are returned
- **AND** 404 error if file doesn't exist

#### Scenario: Handle missing file
- **WHEN** requested conversation file doesn't exist
- **THEN** the system returns 404 Not Found error
- **AND** error message: "Conversation not found"
- **AND** system logs: "Conversation file not found: {id}"

#### Scenario: Handle corrupted JSON
- **WHEN** conversation file is corrupted or invalid JSON
- **THEN** the system logs error with file path
- **AND** the system returns error: "Failed to load conversation"
- **AND** the system suggests manual file inspection

#### Scenario: Cache conversation in memory
- **WHEN** conversation is loaded
- **THEN** it may be cached in memory for quick access
- **AND** cache is invalidated when file changes
- **AND** cache reduces disk I/O for frequent access

### Requirement: Conversation Deletion
The system SHALL safely delete conversations and their files.

#### Scenario: Delete conversation
- **WHEN** user requests to delete conversation
- **THEN** the system deletes `data/conversations/{id}.json`
- **AND** the system confirms deletion
- **AND** return status: "Conversation deleted successfully"

#### Scenario: Prevent double deletion
- **WHEN** user tries to delete non-existent conversation
- **THEN** the system returns 404 Not Found
- **AND** no error is logged (expected behavior)

#### Scenario: Archive instead of delete (optional)
- **WHEN** deletion is requested with archiveInstead flag
- **THEN** the file is moved to `data/conversations/archived/{id}.json`
- **AND** the conversation is not permanently deleted
- **AND** archived conversations can be restored

### Requirement: Conversation API Endpoints
The system SHALL provide REST API endpoints for conversation management.

#### Scenario: List conversations endpoint
- **WHEN** GET request to `/v1/conversations`
- **THEN** the system returns JSON array of conversations
- **AND** each item includes: id, title, createdAt, messageCount
- **AND** list is sorted by createdAt descending (newest first)

#### Scenario: Get conversation detail endpoint
- **WHEN** GET request to `/v1/conversations/{id}`
- **THEN** the system returns full conversation with all messages
- **AND** response includes: id, title, messages[], model, createdAt, updatedAt

#### Scenario: Create conversation endpoint
- **WHEN** POST request to `/v1/conversations` with initial message
- **THEN** a new conversation is created
- **AND** the initial message is stored
- **AND** system returns: { id: "conv_...", title: "...", ... }

#### Scenario: Delete conversation endpoint
- **WHEN** DELETE request to `/v1/conversations/{id}`
- **THEN** the conversation is deleted from storage
- **AND** system returns: { success: true, message: "Deleted" }

#### Scenario: Update conversation title endpoint (optional)
- **WHEN** PATCH request to `/v1/conversations/{id}` with new title
- **THEN** the title field is updated in the file
- **AND** updatedAt timestamp is refreshed
- **AND** all messages are preserved

### Requirement: Conversation Title Auto-generation
The system SHALL automatically generate meaningful conversation titles from initial messages.

#### Scenario: Generate title from first message
- **WHEN** a conversation is created
- **THEN** the system extracts first 50 characters from user's first message
- **AND** this becomes the conversation title
- **AND** special characters are sanitized

#### Scenario: Preserve user-provided title
- **WHEN** user provides a title in create request
- **THEN** the user-provided title is used
- **AND** auto-generation is skipped
- **AND** title is stored as-is

#### Scenario: Update title from context
- **WHEN** conversation develops
- **THEN** the system may optionally suggest better titles
- **AND** suggestion is based on overall conversation content
- **AND** user can accept or reject suggestion

### Requirement: Message Part Handling
The system SHALL properly store and retrieve different message part types.

#### Scenario: Store text parts
- **WHEN** a message contains text
- **THEN** it's stored as: { text: "message content" }
- **AND** text is preserved exactly as received

#### Scenario: Store image parts
- **WHEN** a message contains image
- **THEN** it's stored as: { inline_data: { mime_type: "...", data: "base64" } }
- **AND** base64 data is preserved for later use

#### Scenario: Store mixed content
- **WHEN** a message contains multiple parts
- **THEN** all parts are stored in the parts array
- **AND** part order is preserved
- **AND** each part maintains its type and content

#### Scenario: Reconstruct multimodal message
- **WHEN** loading a message with image and text
- **THEN** both parts are available in the response
- **AND** client can reconstruct the message
- **AND** client can display image and text together

### Requirement: Data Consistency and Reliability
The system SHALL maintain data integrity and handle edge cases reliably.

#### Scenario: Atomic file writes
- **WHEN** saving a conversation
- **THEN** the write operation is atomic
- **AND** partial writes are prevented
- **AND** existing file is not corrupted if write fails

#### Scenario: Concurrent read access
- **WHEN** multiple processes read same conversation
- **THEN** all can read without blocking
- **AND** reads return the latest saved version
- **AND** no read conflicts occur

#### Scenario: Handle filesystem errors
- **WHEN** disk is full or permissions denied
- **THEN** the system logs error with details
- **AND** user receives error: "Failed to save conversation"
- **AND** the system suggests checking disk space

#### Scenario: Backup and recovery
- **WHEN** application crashes during save
- **THEN** the old version of file remains intact
- **AND** no data is permanently lost
- **AND** next read will get last successful version

### Requirement: Conversation Export and Format
The system SHALL support exporting conversations to different formats for portability.

#### Scenario: Export as JSON
- **WHEN** user requests JSON export
- **THEN** the conversation is exported in standard JSON format
- **AND** the file can be imported later
- **AND** all data is preserved exactly

#### Scenario: Export as Markdown (optional)
- **WHEN** user requests Markdown export
- **THEN** conversation is formatted as readable Markdown
- **AND** messages are formatted as quotes/dialogue
- **AND** code blocks are preserved
- **AND** images are embedded as data URIs (optional)

#### Scenario: Bulk export conversations
- **WHEN** user requests to export all conversations
- **THEN** all conversations are packaged (as zip or tar)
- **AND** each conversation is in separate file
- **AND** export can be used for backup

