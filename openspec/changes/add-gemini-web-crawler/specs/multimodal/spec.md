# Multimodal Support Capability

## ADDED Requirements

### Requirement: Image Input Handling
The system SHALL accept image input in base64 encoding and convert it for use in messages.

#### Scenario: Accept base64 encoded image
- **WHEN** a message includes image data in base64 format
- **THEN** the system decodes the base64 string to binary data
- **AND** the MIME type is extracted from the request (image/jpeg, image/png, etc.)

#### Scenario: Validate MIME type
- **WHEN** an image is provided
- **THEN** the system checks that MIME type is one of: image/jpeg, image/png, image/webp
- **AND** if MIME type is invalid, error is returned: "Unsupported image format"
- **AND** all other MIME types are rejected

#### Scenario: Validate image size
- **WHEN** an image is provided
- **THEN** the system checks the binary size in bytes
- **AND** if size exceeds 4MB, the system attempts to compress
- **AND** if after compression still > 4MB, error is returned: "Image too large even after compression"

#### Scenario: Decode multiple images in one request
- **WHEN** a message includes multiple images
- **THEN** each image is processed separately
- **AND** all images are uploaded in order
- **AND** all images are included in the final message

### Requirement: Image Compression
The system SHALL automatically compress images that exceed 4MB to stay within limits.

#### Scenario: Compress oversized image
- **WHEN** an image exceeds 4MB
- **THEN** the system uses Sharp library to compress it
- **AND** compression reduces image dimensions and quality
- **AND** compressed image is < 4MB
- **AND** compression process is logged in debug mode

#### Scenario: Adjust compression quality
- **WHEN** compression is needed
- **THEN** the system starts with quality 80%
- **AND** if still > 4MB, quality is reduced to 60%
- **AND** if still > 4MB, quality is reduced to 40%
- **AND** compression stops at quality 40% (size depends on original)

#### Scenario: Preserve image format during compression
- **WHEN** compressing an image
- **THEN** the original MIME type is maintained
- **AND** a JPEG stays JPEG, PNG stays PNG, etc.
- **AND** lossless formats (PNG, WebP) are handled appropriately

#### Scenario: Handle compression errors
- **WHEN** Sharp library fails to process image
- **THEN** the system logs error: "Image compression failed: [error]"
- **AND** the system attempts to use original image anyway
- **AND** if original is too large, returns error

### Requirement: Image Upload to Page
The system SHALL upload images to the Gemini website interface with proper wait mechanisms.

#### Scenario: Find file upload element
- **WHEN** uploading an image
- **THEN** the system locates the image upload input element
- **AND** configured selectors in config/selectors.json are used
- **AND** backup selectors are tried if primary fails

#### Scenario: Write image to temporary file
- **WHEN** an image is ready to upload
- **THEN** the system writes the image to temporary file
- **AND** file location is /tmp/gemini_upload_[random_id]_.[extension]
- **AND** file is created in system temp directory
- **AND** file permissions are set to readable

#### Scenario: Upload via Puppeteer uploadFile
- **WHEN** temporary file is ready
- **THEN** the system uses Puppeteer's uploadFile() method
- **AND** the file is uploaded to the file input element
- **AND** the upload is sent to browser
- **AND** the browser processes the upload

#### Scenario: Detect upload completion
- **WHEN** file is uploaded
- **THEN** the system monitors the page for image preview
- **AND** MutationObserver watches for image attachment UI
- **AND** system waits up to 10 seconds for preview to appear
- **AND** when preview appears, upload is considered complete

#### Scenario: Clean up temporary file
- **WHEN** upload is complete or failed
- **THEN** the temporary file is deleted from disk
- **AND** the system ensures cleanup even on error
- **AND** no temporary files are left behind

#### Scenario: Handle upload errors
- **WHEN** file upload fails
- **THEN** temporary file is cleaned up
- **AND** error is returned: "Image upload failed"
- **AND** the system logs detailed error information

### Requirement: Image in Message Context
The system SHALL properly handle images within messages sent to Gemini.

#### Scenario: Include image and text in same message
- **WHEN** a message includes both image and text
- **THEN** the image is uploaded first
- **AND** the text is typed into input field
- **AND** both are sent together as single message

#### Scenario: Send image-only message
- **WHEN** a message includes only image (no text)
- **THEN** the image is uploaded
- **AND** a minimal prompt or placeholder text may be added
- **AND** message is sent successfully

#### Scenario: Multiple images with shared text
- **WHEN** a message includes multiple images and text
- **THEN** all images are uploaded in order
- **AND** the text is typed once
- **AND** message is sent with all images and text

#### Scenario: Image format in response
- **WHEN** Gemini responds to image input
- **THEN** the response may reference the image content
- **AND** response text is captured normally
- **AND** Gemini's response analysis of image is included

### Requirement: Supported Image Formats and Limits
The system SHALL document and enforce supported image formats and size limits.

#### Scenario: JPEG support
- **WHEN** JPEG image (image/jpeg) is provided
- **THEN** the system accepts and processes it
- **AND** compression applies if > 4MB

#### Scenario: PNG support
- **WHEN** PNG image (image/png) is provided
- **THEN** the system accepts and processes it
- **AND** compression applies if > 4MB

#### Scenario: WebP support
- **WHEN** WebP image (image/webp) is provided
- **THEN** the system accepts and processes it
- **AND** compression applies if > 4MB

#### Scenario: Reject unsupported formats
- **WHEN** image with unsupported format is provided (GIF, BMP, etc.)
- **THEN** error is returned: "Unsupported image format: [format]"
- **AND** error lists supported formats

#### Scenario: Size limit enforcement
- **WHEN** image processing occurs
- **THEN** 4MB is the maximum allowed size (after compression)
- **AND** this limit is documented in API documentation
- **AND** limit is enforced before upload attempt

