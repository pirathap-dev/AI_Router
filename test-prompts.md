# AI Router Test Scenarios

Select the text in each section, right-click, choose **"Route & Ask AI"**, and observe the output logs to see how it routes based on complexity!

---

### 🟢 Test 1: Simple text prompt (Complexity 1-3)
*Expected: Routes to Groq Llama 3.1 8B or Gemini Flash*

Translate the following sentence to French, Spanish, and Japanese:
"The quick brown fox jumps over the lazy dog."

---

### 🟡 Test 2: Medium code debugging (Complexity 4-6)
*Expected: Routes to Gemini Flash or Groq Llama 70B. Try adding the comment: "Why is it returning undefined?"*

```javascript
function calculateTotal(items, taxRate) {
  let sum = 0;
  for (let i = 0; i <= items.length; i++) {
    sum += items[i].price;
  }
  let total = sum * (1 + taxRate);
  // return total;
}

const cart = [{price: 10}, {price: 20}];
console.log(calculateTotal(cart, 0.05));
```

---

### 🔴 Test 3: Complex architectural design (Complexity 7-10)
*Expected: Routes to Groq Llama 70B, Gemini 1.5 Pro, or DeepSeek R1. Try adding the comment: "Write the implementation."*

```typescript
// I need an architecture design for a highly scalable, real-time chat application 
// using WebSockets, Redis for Pub/Sub, and Node.js microservices. 
// We need to handle 1 million concurrent connections. 
// 
// Please analyze the performance implications of horizontal scaling vs vertical scaling
// for the websocket gateway layer, and provide a comprehensive system design
// including security, load balancing, and database schema recommendations.
```

---

### 📦 Test 4: Caching mechanism
*Expected: Instant response, 0 tokens used.*

1. Select **Test 1** and run it. Wait for the response.
2. Select **Test 1** and run it *again*. 
3. Watch the logs — it should instantly say `📦 CACHED RESPONSE` and use 0 API tokens.
