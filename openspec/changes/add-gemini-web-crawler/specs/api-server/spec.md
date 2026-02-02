# REST API Server Capability

## ADDED Requirements

### Requirement: Express HTTP Server
The system SHALL provide an HTTP server using Express.js that listens on a configurable port.

#### Scenario: Start HTTP server
- **WHEN** application starts
- **THEN** an Express HTTP server is created
- **AND** the server listens on port 3000 (or configurable via PORT env var)
- **AND** the server logs: "Server started on port 3000"

#### Scenario: Handle graceful shutdown
- **WHEN** application receives SIGTERM or SIGINT signal
- **THEN** the server stops accepting new connections
- **AND** existing connections are drained
- **AND** Puppeteer browser is closed
- **AND** the process exits cleanly

#### Scenario: Respond to health check
- **WHEN** server is running
- **THEN** HTTP GET requests can be made to the server
- **AND** the server responds with HTTP status codes
- **AND** the server follows standard HTTP conventions

### Requirement: Gemini API v1 Compatibility
The system SHALL provide endpoints compatible with Google Gemini API v1 specification.

#### Scenario: Generate content synchronously
- **WHEN** POST request to `/v1/models/{model}:generateContent`
- **THEN** the system processes the request
- **AND** the system returns a JSON response
- **AND** the response follows Gemini API format

#### Scenario: Stream content generation
- **WHEN** POST request to `/v1/models/{model}:streamGenerateContent`
- **THEN** the system sets up Server-Sent Events (SSE) connection
- **AND** response is streamed in real-time chunks
- **AND** client can receive partial responses

#### Scenario: List available models
- **WHEN** GET request to `/v1/models`
- **THEN** the system returns JSON with available models
- **AND** models include: gemini-2.0-flash-exp, gemini-2.0-flash, etc.
- **AND** each model has id and displayName fields

#### Scenario: Get model details
- **WHEN** GET request to `/v1/models/{model}`
- **THEN** the system returns details for specified model
- **AND** response includes: name, displayName, description, etc.
- **AND** 404 error if model not found

#### Scenario: Accept multimodal requests
- **WHEN** POST request includes image data in parts array
- **THEN** the system processes both text and image
- **AND** image is extracted and uploaded to Gemini
- **AND** message is sent with both text and image

#### Scenario: Preserve request format compatibility
- **WHEN** client sends request in Gemini API format
- **THEN** no format conversion is needed
- **AND** the system directly uses the request structure
- **AND** response follows identical format

### Requirement: Health Check Endpoint
The system SHALL provide a health check endpoint that reports system status.

#### Scenario: Health check success
- **WHEN** GET request to `/health`
- **THEN** the system returns HTTP 200 status
- **AND** response is JSON with health information
- **AND** response includes: { status: "ok", timestamp: "...", checks: {...} }

#### Scenario: Check browser status
- **WHEN** health check runs
- **THEN** the system checks if Puppeteer browser is initialized
- **AND** response includes: { browserReady: true/false }
- **AND** if browser crashed, browserReady is false

#### Scenario: Check session validity
- **WHEN** health check runs
- **THEN** the system checks if Google session is still valid
- **AND** response includes: { sessionValid: true/false }
- **AND** if session expired, sessionValid is false

#### Scenario: Check selectors configuration
- **WHEN** health check runs
- **THEN** the system verifies config/selectors.json is valid
- **AND** response includes: { selectorsValid: true/false }
- **AND** if selectors file is missing or invalid, selectorsValid is false

#### Scenario: Check queue status
- **WHEN** health check runs
- **THEN** the system includes request queue statistics
- **AND** response includes: { queueSize: N, maxQueueSize: 100 }
- **AND** this helps monitor queue health

### Requirement: Request Validation
The system SHALL validate all API requests using Zod schemas.

#### Scenario: Validate generateContent request
- **WHEN** POST request to generateContent endpoint
- **THEN** the system validates request body against schema
- **AND** if invalid, returns 400 Bad Request
- **AND** error response includes: { error: "Validation failed", details: [...] }

#### Scenario: Required fields validation
- **WHEN** request is missing required fields
- **THEN** the system rejects with validation error
- **AND** error message indicates which fields are required
- **AND** error message provides expected format

#### Scenario: Type validation
- **WHEN** request includes fields with wrong types
- **THEN** the system rejects with type error
- **AND** error indicates expected type and actual type
- **AND** no data is processed

#### Scenario: Deep structure validation
- **WHEN** validating nested structures (contents, parts)
- **THEN** the system validates all levels
- **AND** invalid nested objects are caught
- **AND** error indicates path to invalid field

### Requirement: Error Handling and Responses
The system SHALL handle errors consistently and return standard error responses.

#### Scenario: Convert app errors to HTTP responses
- **WHEN** application throws an error
- **THEN** the error handler middleware catches it
- **AND** the error is converted to standard HTTP response
- **AND** response includes: { error: "message", code: "ERROR_CODE" }

#### Scenario: Return appropriate HTTP status codes
- **WHEN** different errors occur
- **THEN** appropriate HTTP status is returned:
  - 400 for validation errors
  - 401 for authentication errors
  - 429 for rate limit errors
  - 500 for server errors
  - 503 for service unavailable

#### Scenario: Error logging
- **WHEN** an error occurs
- **THEN** the error is logged with full details
- **AND** user receives a sanitized error message
- **AND** sensitive information is not exposed

#### Scenario: Recovery from transient errors
- **WHEN** a transient error occurs (network timeout)
- **THEN** the request is retried automatically
- **AND** user is not immediately notified of retry
- **AND** if retries fail, user gets final error

### Requirement: Rate Limiting
The system SHALL rate limit API requests to prevent abuse and simulate normal usage patterns.

#### Scenario: Rate limit window
- **WHEN** requests arrive
- **THEN** the system tracks requests per IP/client
- **AND** limit applies to 15-minute (900s) windows
- **AND** each window is independent

#### Scenario: Enforce request limit
- **WHEN** requests exceed limit (100 per 15 min)
- **THEN** additional requests are rejected
- **AND** HTTP 429 Too Many Requests is returned
- **AND** response includes: { error: "Rate limit exceeded" }

#### Scenario: Reset limit on window expiry
- **WHEN** time window expires
- **THEN** request counter is reset
- **AND** client can make new requests
- **AND** limit applies to new window

#### Scenario: Provide rate limit info in headers
- **WHEN** response is sent
- **THEN** rate limit headers are included:
  - X-RateLimit-Limit: 100
  - X-RateLimit-Remaining: N
  - X-RateLimit-Reset: timestamp
- **AND** client can use these to manage requests

### Requirement: CORS and Cross-Origin Support
The system SHALL support cross-origin requests from web applications.

#### Scenario: Accept requests from different origins
- **WHEN** browser makes cross-origin request
- **THEN** server sends appropriate CORS headers
- **AND** Access-Control-Allow-Origin header is set (or *)
- **AND** preflight OPTIONS requests are handled

#### Scenario: Handle OPTIONS preflight
- **WHEN** browser sends OPTIONS request
- **THEN** server responds with 200 OK
- **AND** CORS headers are included
- **AND** no actual operation is performed

