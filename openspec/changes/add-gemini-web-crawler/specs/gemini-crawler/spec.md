# Gemini Web Crawler Capability

## ADDED Requirements

### Requirement: Message Input and Sending
The system SHALL accept text and multimodal input, send it to Gemini website, and manage the UI interactions.

#### Scenario: Locate input element
- **WHEN** navigating to Gemini chat page
- **THEN** the system uses multiple backup selectors to find the input textarea
- **AND** selectors are configurable in `config/selectors.json`
- **AND** the system retries up to 3 backup selectors
- **AND** an error is logged if no input element is found

#### Scenario: Type text into input
- **WHEN** a message text is provided
- **THEN** the system uses Puppeteer's page.type() to simulate human typing
- **AND** typing speed includes random delays (50-150ms per character)
- **AND** the text appears in the input field character by character

#### Scenario: Attach image before sending
- **WHEN** a message includes image data
- **THEN** the system first uploads the image to the page
- **AND** the image appears in the message preview
- **AND** then the text is typed into the input field
- **AND** finally the send button is clicked

#### Scenario: Send message by clicking button
- **WHEN** the message is ready to send
- **THEN** the system locates the send button using configured selector
- **AND** the system waits for the input field to be in a valid state
- **AND** the system clicks the send button
- **AND** the button click is logged in debug mode

#### Scenario: Wait for button to enable
- **WHEN** the message input is empty or invalid
- **THEN** the send button is disabled
- **AND** when text is entered, the button becomes enabled
- **AND** the system waits for button enablement before sending

#### Scenario: Handle send button not found
- **WHEN** the send button cannot be located
- **THEN** the system logs an error: "Send button not found, UI may have changed"
- **AND** the system retries with backup selectors
- **AND** if all attempts fail, returns error to user

### Requirement: Stream Response Capture
The system SHALL capture streaming responses from Gemini website as they appear in real-time.

#### Scenario: Monitor response container
- **WHEN** send button is clicked
- **THEN** the system sets up a MutationObserver on the response container
- **AND** the observer monitors for new text content
- **AND** the observer is configured with childList, subtree, and characterData options

#### Scenario: Extract streaming text
- **WHEN** Gemini website streams the response
- **THEN** the system extracts text as it updates in real-time
- **AND** partial responses are accumulated into a complete message
- **AND** formatting like code blocks and lists are preserved

#### Scenario: Detect response completion
- **WHEN** the response stream ends
- **THEN** the system detects 500ms of no updates
- **AND** the system considers the response complete
- **AND** the MutationObserver is disconnected
- **AND** the complete response text is returned

#### Scenario: Handle timeout during streaming
- **WHEN** response streaming takes longer than configured timeout (60s)
- **THEN** the system stops waiting
- **AND** the system returns whatever response was captured so far
- **AND** the system logs a warning: "Response streaming timeout after Xs"

#### Scenario: Extract text with formatting
- **WHEN** extracting response text
- **THEN** markdown formatting is preserved (bold, italic, code, lists)
- **AND** code blocks with language tags are captured
- **AND** tables are preserved as text
- **AND** links are preserved as markdown format

### Requirement: Error Detection and Handling
The system SHALL detect and properly handle errors during message processing.

#### Scenario: Detect authentication error
- **WHEN** Gemini website shows "Please sign in" message
- **THEN** the system detects this via configured error selector
- **AND** the system returns error: "Not authenticated, session expired"
- **AND** the system marks session as invalid

#### Scenario: Detect UI selector failure
- **WHEN** configured selectors fail to find elements
- **THEN** the system logs: "Selector failed: [selector_name]"
- **AND** the system tries backup selectors
- **AND** if all fail, returns: "UI changed, selectors need update"

#### Scenario: Detect network error
- **WHEN** Gemini website becomes unreachable
- **THEN** the system catches network error from Puppeteer
- **AND** the system retries up to 3 times with exponential backoff
- **AND** after all retries fail, returns error with retry count

#### Scenario: Detect rate limiting
- **WHEN** Gemini website shows "Too many requests" message
- **THEN** the system detects this via error indicator
- **AND** the system returns: "Rate limited by Gemini, please try again later"
- **AND** the system logs: "warn: Rate limited from Gemini"

### Requirement: Message Queue Management
The system SHALL ensure requests are processed serially to avoid concurrent access conflicts.

#### Scenario: Enqueue request
- **WHEN** a new message request arrives
- **THEN** the system adds it to the request queue
- **AND** the request is assigned a unique queue ID
- **AND** the system returns immediately with queue ID

#### Scenario: Process queue sequentially
- **WHEN** the queue has pending requests
- **THEN** the system processes them one by one
- **AND** no two requests process concurrently
- **AND** each request completes before the next starts

#### Scenario: Enforce queue size limit
- **WHEN** the queue size reaches maximum (default 100)
- **THEN** new requests are rejected
- **AND** an error is returned: "Request queue full"
- **AND** the system logs: "warn: Request queue full"

#### Scenario: Request timeout
- **WHEN** a request processing takes longer than timeout (60s)
- **THEN** the request is terminated
- **AND** an error is returned: "Request timeout"
- **AND** the queue continues with next request

#### Scenario: Handle request failure
- **WHEN** a request fails with an error
- **THEN** the error is recorded
- **AND** the queue continues with the next request
- **AND** the error is returned to the client

### Requirement: Conversation History Extraction
The system SHALL be able to extract and manage conversation history from the Gemini website.

#### Scenario: Extract conversation list
- **WHEN** requesting to list all conversations
- **THEN** the system navigates to conversation list view
- **AND** the system extracts all conversation items
- **AND** each conversation's title and last message preview are captured

#### Scenario: Extract conversation detail
- **WHEN** opening a specific conversation
- **THEN** the system loads the full message history
- **AND** all messages with sender (user/model) and timestamps are captured
- **AND** any media content is noted

#### Scenario: Extract message metadata
- **WHEN** extracting messages
- **THEN** each message includes: sender role, text content, timestamp
- **AND** media references (images) are noted but not downloaded
- **AND** message order is preserved

