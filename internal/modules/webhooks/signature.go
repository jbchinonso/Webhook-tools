package webhooks

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"strings"
)

// SignatureHeader is the HTTP header a sender must set when the target
// Endpoint has a Secret configured. Its value is the lowercase hex-encoded
// HMAC-SHA256 of the raw request body, keyed by that secret.
const SignatureHeader = "X-Webhook-Signature"

// verifySignature reports whether signature is the correct HMAC-SHA256 of
// body under secret. Comparison is constant-time to avoid leaking the
// correct signature through response-timing differences.
func verifySignature(secret string, body []byte, signature string) bool {
	if signature == "" {
		return false
	}
	expected := computeSignature(secret, body)
	return hmac.Equal([]byte(strings.ToLower(signature)), []byte(expected))
}

func computeSignature(secret string, body []byte) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(body)
	return hex.EncodeToString(mac.Sum(nil))
}
