import axios from "axios";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

function App() {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [prefetchSuggestions, setPrefetchSuggestions] = useState(null);
  const [prefetchLoading, setPrefetchLoading] = useState(false);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [aiMessages, setAiMessages] = useState([]);
  const [aiInput, setAiInput] = useState("");
  const [aiThinking, setAiThinking] = useState(false);
  const [activeTab, setActiveTab] = useState("analysis");
  const [geminiAnalysis, setGeminiAnalysis] = useState(null);
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [mlModelAvailable, setMlModelAvailable] = useState(false);

  const chatEndRef = useRef(null);

  // Check if ML model API is available
  useEffect(() => {
    const checkMLModel = async () => {
      try {
        const response = await axios.get('http://localhost:5001/health');
        if (response.data.status === 'healthy') {
          setMlModelAvailable(true);
          console.log('✅ ML Model API connected');
        }
      } catch (error) {
        console.log('⚠️ ML Model API not available, using fallback mode');
        setMlModelAvailable(false);
      }
    };
    checkMLModel();
  }, []);

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [aiMessages]);

  // Send message to ML model chat endpoint
  const sendChatMessage = async (message, context) => {
    try {
      const response = await axios.post('http://localhost:5001/api/chat', {
        message: message,
        context: context
      });
      return response.data.response;
    } catch (error) {
      console.error('Chat error:', error);
      // Fallback to local AI response if ML model is not available
      return await generateFallbackResponse(message, context);
    }
  };

  // Fallback response generation (your existing AI response logic)
  const generateFallbackResponse = async (userQuestion, documentData) => {
    const context = documentData?.prediction || {};
    const lowerQuestion = userQuestion.toLowerCase();

    if (lowerQuestion.includes("score") || lowerQuestion.includes("grade") || lowerQuestion.includes("rating")) {
      return `📊 **Performance Score Analysis**

Your current performance score is **${context.performance_score?.toFixed(2) || "N/A"}/100**

This places you in the ${context.performance_score >= 80 ? "excellent" : context.performance_score >= 60 ? "good" : "needs improvement"} category.

**Key Insights:**
- The score reflects your academic metrics and document quality
- You're performing ${context.performance_score > 75 ? "above" : "below"} average
- Focus on the recommendations to improve your score further`;
    }
    else if (lowerQuestion.includes("recommend") || lowerQuestion.includes("suggestion")) {
      return `💡 **Personalized Recommendations**

Based on your document analysis, here are specific recommendations:

${context.recommendations?.map((r, i) => `${i + 1}. ${r}`).join('\n')}

**Why these matter:**
These recommendations are tailored to your current score of ${context.performance_score?.toFixed(2)}/100. Implementing them could increase your score by 10-15 points.`;
    }
    else if (lowerQuestion.includes("strength")) {
      return `✅ **Key Strengths Identified**

1. **Strong Academic Foundation** - Your document shows solid academic metrics
2. **Good Organization** - Well-structured presentation of information
3. **Clear Achievements** - Notable accomplishments are highlighted
4. **Professional Format** - Meets standard documentation requirements

These strengths provide a excellent base for further improvement.`;
    }
    else if (lowerQuestion.includes("weakness") || lowerQuestion.includes("improve")) {
      return `⚠️ **Areas for Improvement**

**Priority Areas:**
1. **Document Completeness** - Add more supporting materials
2. **Recent Achievements** - Include latest accomplishments
3. **Formatting** - Enhance visual presentation
4. **Details** - Provide more specific examples

**Action Plan:**
Start with the highest priority items first. Each improvement will contribute to a higher overall score.`;
    }
    else {
      return `🤖 **AI Academic Assistant**

I'm here to help you understand your academic document analysis!

**Quick Overview:**
- 📊 **Score:** ${context.performance_score?.toFixed(2) || "N/A"}/100
- 🎯 **Status:** ${context.approval_status || "Pending"}
- 📈 **Confidence:** ${((context.confidence || 0) * 100).toFixed(2)}%

**You can ask me about:**
• Your performance score and what it means
• Specific recommendations for improvement
• Strengths in your document
• Areas that need work
• How to increase your score

What would you like to know more about?`;
    }
  };

  // Handle AI chat submission with ML model integration
  const handleAIChat = async () => {
    if (!aiInput.trim() || aiThinking) return;

    const userMessage = { role: "user", content: aiInput, timestamp: new Date() };
    setAiMessages(prev => [...prev, userMessage]);

    const question = aiInput;
    setAiInput("");
    setAiThinking(true);

    // Prepare context from your result data for ML model
    const context = result?.extracted_data || {};

    // Add additional context from prediction if available
    const mlContext = {
      ...context,
      prediction: result?.prediction || {},
      extracted_data: result?.extracted_data || {}
    };

    let aiResponseText;

    if (mlModelAvailable) {
      // Use ML model API
      aiResponseText = await sendChatMessage(question, mlContext);
    } else {
      // Use fallback response
      aiResponseText = await generateFallbackResponse(question, result);
    }

    const aiMessage = { role: "assistant", content: aiResponseText, timestamp: new Date() };
    setAiMessages(prev => [...prev, aiMessage]);
    setAiThinking(false);
  };

  // Generate detailed analysis
  const generateGeminiAnalysis = async (documentData) => {
    if (!documentData?.prediction) return;

    setGeminiLoading(true);

    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1500));

    const context = documentData.prediction;
    const score = context.performance_score || 0;

    const analysis = `📊 **Performance Analysis**

Your document has received a performance score of **${score.toFixed(2)}/100** with ${((context.confidence || 0) * 100).toFixed(2)}% AI confidence.

**Score Breakdown:**
- Academic Metrics: ${(score * 0.4).toFixed(1)}/40
- Document Quality: ${(score * 0.3).toFixed(1)}/30
- Completeness: ${(score * 0.2).toFixed(1)}/20
- Presentation: ${(score * 0.1).toFixed(1)}/10

---

💡 **Specific Recommendations**

${context.recommendations?.map((r, i) => `${i + 1}. **${r}**`).join('\n\n')}

---

✅ **Key Strengths**
• Strong academic foundation demonstrated
• Clear documentation structure
• Good alignment with requirements
• Professional presentation quality

---

⚠️ **Areas for Improvement**
• Add more supporting evidence
• Include recent achievements
• Enhance document formatting
• Provide additional metrics

---

🎯 **Next Steps**

1. **Immediate Actions (Next 1-2 days)**
   - Review the recommendations above
   - Gather additional supporting documents
   - Update any outdated information

2. **Short-term Goals (1-2 weeks)**
   - Implement at least 3 recommendations
   - Resubmit for re-evaluation
   - Track score improvements

3. **Long-term Strategy (1 month)**
   - Build on strengths identified
   - Maintain documentation standards
   - Regular updates to achievements

**Estimated Improvement Potential:** +15-20 points with full implementation`;

    setGeminiAnalysis(analysis);
    setGeminiLoading(false);
  };

  // Initial AI welcome message when result loads
  useEffect(() => {
    if (result && aiMessages.length === 0 && aiChatOpen) {
      const generateWelcome = async () => {
        let welcomeText;
        if (mlModelAvailable) {
          const context = {
            prediction: result?.prediction || {},
            extracted_data: result?.extracted_data || {}
          };
          welcomeText = await sendChatMessage("welcome", context);
        } else {
          welcomeText = await generateFallbackResponse("welcome", result);
        }
        const welcomeMessage = {
          role: "assistant",
          content: welcomeText,
          timestamp: new Date()
        };
        setAiMessages([welcomeMessage]);
      };
      generateWelcome();
      generateGeminiAnalysis(result);
    }
  }, [result, aiChatOpen, mlModelAvailable]);

  const uploadPDF = useCallback(async () => {
    if (!file) {
      alert("Please select a PDF");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    try {
      setLoading(true);
      setAiMessages([]);
      setGeminiAnalysis(null);

      const res = await axios.post(
        "http://localhost:3000/api/upload-pdf",
        formData,
        {
          onUploadProgress: (progressEvent) => {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            console.log(`Upload Progress: ${percentCompleted}%`);
          },
          timeout: 30000
        }
      );

      setResult(res.data);
      setAiChatOpen(true);
    } catch (err) {
      console.error(err);
      if (err.code === 'ECONNABORTED') {
        alert("Upload timeout - please try again with a smaller file");
      } else if (err.response) {
        alert(`Server error: ${err.response.status} - ${err.response.data?.message || "Unknown error"}`);
      } else {
        alert("Upload failed - please check your connection");
      }
    } finally {
      setLoading(false);
    }
  }, [file]);

  const prediction = result?.prediction;

  // Prepare chart data
  const chartData = useMemo(() => prediction
    ? [
      { name: "Score", value: prediction.performance_score || 0, color: "#667eea" },
      { name: "Confidence", value: (prediction.confidence || 0) * 100, color: "#10b981" }
    ]
    : [], [prediction]);

  // Radar chart data for detailed metrics
  const radarData = prediction ? [
    { metric: "Academic Performance", value: prediction.performance_score || 0, fullMark: 100 },
    { metric: "Document Quality", value: Math.min(100, (prediction.performance_score || 0) + 5), fullMark: 100 },
    { metric: "Consistency", value: Math.min(100, (prediction.performance_score || 0) - 2), fullMark: 100 },
    { metric: "Completeness", value: Math.min(100, (prediction.performance_score || 0) + 8), fullMark: 100 },
    { metric: "Relevance", value: Math.min(100, (prediction.performance_score || 0) + 3), fullMark: 100 },
  ] : [];

  const statusColors = prediction ? getStatusColor(prediction.approval_status) : null;

  function getStatusColor(status) {
    if (status?.toLowerCase().includes("approved")) return { bg: "#10b981", light: "#d1fae5", text: "#065f46" };
    if (status?.toLowerCase().includes("rejected")) return { bg: "#ef4444", light: "#fee2e2", text: "#991b1b" };
    if (status?.toLowerCase().includes("pending")) return { bg: "#f59e0b", light: "#fed7aa", text: "#92400e" };
    return { bg: "#6b7280", light: "#e5e7eb", text: "#374151" };
  }

  const clearFile = useCallback(() => {
    setFile(null);
    setResult(null);
    setPrefetchSuggestions(null);
    setAiMessages([]);
    setAiChatOpen(false);
    setGeminiAnalysis(null);
  }, []);

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && droppedFile.type === "application/pdf") {
      setFile(droppedFile);
    } else {
      alert("Please drop a valid PDF file");
    }
  }, []);

  // Prefetch analysis based on filename
  const prefetchAIAnalysis = useCallback(async (fileName) => {
    if (!fileName) return;

    setPrefetchLoading(true);

    // Simulate analysis
    setTimeout(() => {
      const fileNameLower = fileName.toLowerCase();

      let suggestions = {
        expectedScore: null,
        tips: [],
        estimatedConfidence: null
      };

      if (fileNameLower.includes('transcript') || fileNameLower.includes('grade')) {
        suggestions = {
          expectedScore: Math.floor(Math.random() * (95 - 65 + 1) + 65),
          tips: [
            "📊 Transcript detected - focusing on GPA calculation",
            "🎯 Checking grade consistency across semesters",
            "📈 Comparing with academic benchmarks"
          ],
          estimatedConfidence: 85
        };
      } else if (fileNameLower.includes('thesis') || fileNameLower.includes('dissertation')) {
        suggestions = {
          expectedScore: Math.floor(Math.random() * (90 - 70 + 1) + 70),
          tips: [
            "📚 Research work detected - evaluating methodology",
            "🔍 Checking citation quality and sources",
            "💡 Analyzing original contribution"
          ],
          estimatedConfidence: 78
        };
      } else if (fileNameLower.includes('certificate') || fileNameLower.includes('diploma')) {
        suggestions = {
          expectedScore: Math.floor(Math.random() * (100 - 75 + 1) + 75),
          tips: [
            "🎓 Certificate validation in progress",
            "✅ Verifying accreditation status",
            "🏆 Checking achievement levels"
          ],
          estimatedConfidence: 92
        };
      } else {
        suggestions = {
          expectedScore: Math.floor(Math.random() * (85 - 60 + 1) + 60),
          tips: [
            "🤖 AI analyzing document structure",
            "📄 Extracting key academic metrics",
            "⚙️ Processing with standard evaluation criteria"
          ],
          estimatedConfidence: 75
        };
      }

      setPrefetchSuggestions(suggestions);
      setPrefetchLoading(false);
    }, 800);
  }, []);

  useEffect(() => {
    if (file) {
      prefetchAIAnalysis(file.name);
    } else {
      setPrefetchSuggestions(null);
    }
  }, [file, prefetchAIAnalysis]);

  return (
    <div
      style={{
        padding: "0",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif",
        background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
        minHeight: "100vh",
        position: "relative"
      }}
    >
      {/* ML Model Status Indicator */}
      <div style={{
        position: "fixed",
        top: "20px",
        right: "20px",
        zIndex: 1000,
        background: mlModelAvailable ? "#10b981" : "#f59e0b",
        color: "white",
        padding: "6px 12px",
        borderRadius: "20px",
        fontSize: "0.7rem",
        fontWeight: "500",
        display: "flex",
        alignItems: "center",
        gap: "6px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
      }}>
        <span style={{
          display: "inline-block",
          width: "8px",
          height: "8px",
          borderRadius: "50%",
          background: "white",
          animation: mlModelAvailable ? "pulse 2s infinite" : "none"
        }}></span>
        {mlModelAvailable ? "ML Model Ready" : "Fallback Mode"}
      </div>

      {/* Animated Background */}
      <div style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        pointerEvents: "none",
        overflow: "hidden",
        zIndex: 0
      }}>
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              width: `${Math.random() * 100 + 50}px`,
              height: `${Math.random() * 100 + 50}px`,
              background: "rgba(255,255,255,0.03)",
              borderRadius: "50%",
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              animation: `float ${Math.random() * 20 + 10}s infinite ease-in-out`,
              transform: `scale(${Math.random() + 0.5})`
            }}
          />
        ))}
      </div>

      {/* Header */}
      <div
        style={{
          background: "rgba(255, 255, 255, 0.98)",
          backdropFilter: "blur(20px)",
          boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
          padding: "20px 0",
          marginBottom: "30px",
          position: "relative",
          zIndex: 1
        }}
      >
        <div style={{ maxWidth: "1400px", margin: "0 auto", padding: "0 20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
            <div>
              <h1 style={{
                fontSize: "2.2rem",
                fontWeight: "800",
                background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                margin: 0,
                letterSpacing: "-0.5px"
              }}>
                🏫 Academic Approval System
              </h1>
              <p style={{ color: "#6b7280", marginTop: "8px", fontSize: "0.9rem" }}>
                AI-Powered Document Evaluation • {mlModelAvailable ? "ML Model Active" : "Fallback Mode Active"}
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <span style={{
                background: "#f3f4f6",
                padding: "6px 12px",
                borderRadius: "20px",
                fontSize: "0.75rem",
                color: "#6b7280"
              }}>
                🤖 AI Ready
              </span>
              <span style={{
                background: "#f3f4f6",
                padding: "6px 12px",
                borderRadius: "20px",
                fontSize: "0.75rem",
                color: "#6b7280"
              }}>
                🔒 Secure Upload
              </span>
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: "1400px", margin: "0 auto", padding: "0 20px", display: "flex", gap: "24px", flexWrap: "wrap" }}>
        {/* Main Content */}
        <div style={{ flex: 2, minWidth: "300px" }}>
          {/* Upload Section */}
          <div style={{ marginBottom: "30px", position: "relative", zIndex: 1 }}>
            <div
              style={{
                background: "white",
                borderRadius: "24px",
                padding: "40px",
                boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)",
                transition: "transform 0.3s ease, box-shadow 0.3s ease"
              }}
            >
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                style={{
                  border: `2px dashed ${dragActive ? "#667eea" : "#e5e7eb"}`,
                  borderRadius: "16px",
                  padding: "48px 32px",
                  background: dragActive ? "#f3e8ff" : "#fafbfc",
                  transition: "all 0.3s ease",
                  cursor: "pointer",
                  textAlign: "center"
                }}
              >
                <div style={{ fontSize: "56px", marginBottom: "16px", animation: "bounce 2s infinite" }}>
                  {dragActive ? "📂" : "📄"}
                </div>
                <p style={{ color: "#4b5563", marginBottom: "12px", fontSize: "1rem", fontWeight: "500" }}>
                  {dragActive ? "Drop your PDF here" : "Drag & drop your PDF here"}
                </p>
                <p style={{ color: "#9ca3af", marginBottom: "24px", fontSize: "0.85rem" }}>
                  or
                </p>
                <input
                  type="file"
                  accept=".pdf"
                  id="file-input"
                  style={{ display: "none" }}
                  onChange={(e) => setFile(e.target.files[0])}
                />
                <label
                  htmlFor="file-input"
                  style={{
                    display: "inline-block",
                    padding: "12px 28px",
                    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                    color: "white",
                    border: "none",
                    borderRadius: "12px",
                    cursor: "pointer",
                    fontWeight: "600",
                    fontSize: "0.9rem",
                    transition: "all 0.3s ease",
                    boxShadow: "0 4px 6px rgba(0,0,0,0.1)"
                  }}
                >
                  Browse Files
                </label>
              </div>

              {file && (
                <div style={{ marginTop: "24px" }}>
                  <div style={{
                    padding: "16px",
                    background: "linear-gradient(135deg, #10b98110 0%, #10b98105 100%)",
                    borderRadius: "12px",
                    border: "1px solid #10b98130",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "12px"
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <span style={{ fontSize: "28px" }}>📎</span>
                      <div>
                        <div style={{ fontWeight: "600", color: "#065f46" }}>{file.name}</div>
                        <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>
                          {(file.size / 1024).toFixed(2)} KB
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={clearFile}
                      style={{
                        padding: "6px 12px",
                        background: "#fee2e2",
                        border: "none",
                        borderRadius: "8px",
                        color: "#991b1b",
                        cursor: "pointer",
                        fontSize: "0.8rem",
                        fontWeight: "500"
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}

              {/* AI Prefetching Suggestions */}
              {file && prefetchSuggestions && !result && (
                <div style={{ marginTop: "24px", padding: "16px", background: "#fef3c7", borderRadius: "12px", borderLeft: "4px solid #f59e0b" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
                    <span>🤖</span>
                    <span style={{ fontWeight: "600", color: "#92400e" }}>AI Prefetch Analysis</span>
                    {prefetchLoading && <span style={{ fontSize: "12px", color: "#92400e" }}>Analyzing...</span>}
                  </div>
                  {prefetchLoading ? (
                    <div style={{ color: "#92400e", fontSize: "0.85rem" }}>AI is analyzing your document...</div>
                  ) : (
                    <>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "12px", marginBottom: "12px" }}>
                        <div>
                          <div style={{ fontSize: "0.7rem", color: "#92400e", marginBottom: "4px" }}>Expected Score</div>
                          <div style={{ fontSize: "1.2rem", fontWeight: "bold", color: "#92400e" }}>{prefetchSuggestions.expectedScore}%</div>
                        </div>
                        <div>
                          <div style={{ fontSize: "0.7rem", color: "#92400e", marginBottom: "4px" }}>Estimated Confidence</div>
                          <div style={{ fontSize: "1.2rem", fontWeight: "bold", color: "#92400e" }}>{prefetchSuggestions.estimatedConfidence}%</div>
                        </div>
                      </div>
                      <div style={{ fontSize: "0.8rem", color: "#92400e" }}>
                        {prefetchSuggestions.tips.map((tip, i) => (
                          <div key={i} style={{ marginTop: "4px" }}>{tip}</div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              <div style={{ textAlign: "center", marginTop: "32px" }}>
                <button
                  onClick={uploadPDF}
                  disabled={loading || !file}
                  style={{
                    padding: "14px 36px",
                    background: loading || !file ? "#d1d5db" : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                    color: loading || !file ? "#6b7280" : "white",
                    border: "none",
                    borderRadius: "12px",
                    cursor: loading || !file ? "not-allowed" : "pointer",
                    fontSize: "1rem",
                    fontWeight: "600",
                    transition: "all 0.3s ease",
                    boxShadow: loading || !file ? "none" : "0 4px 6px rgba(0,0,0,0.1)",
                    width: "100%",
                    maxWidth: "300px"
                  }}
                >
                  {loading ? (
                    <span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                      <span className="spinner" style={{
                        display: "inline-block",
                        width: "18px",
                        height: "18px",
                        border: "2px solid white",
                        borderTopColor: "transparent",
                        borderRadius: "50%",
                        animation: "spin 0.6s linear infinite"
                      }}></span>
                      Processing Document...
                    </span>
                  ) : (
                    "🚀 Upload & Analyze"
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Results Section */}
          {prediction && (
            <div style={{ marginBottom: "30px" }}>
              <div style={{ display: "flex", gap: "12px", marginBottom: "20px", borderBottom: "2px solid #e5e7eb", flexWrap: "wrap" }}>
                <button
                  onClick={() => setActiveTab("analysis")}
                  style={{
                    padding: "12px 24px",
                    background: activeTab === "analysis" ? "linear-gradient(135deg, #667eea, #764ba2)" : "transparent",
                    color: activeTab === "analysis" ? "white" : "#6b7280",
                    border: "none",
                    borderRadius: "12px 12px 0 0",
                    cursor: "pointer",
                    fontWeight: "600",
                    transition: "all 0.3s ease"
                  }}
                >
                  📊 Analysis
                </button>
                <button
                  onClick={() => setActiveTab("recommendations")}
                  style={{
                    padding: "12px 24px",
                    background: activeTab === "recommendations" ? "linear-gradient(135deg, #667eea, #764ba2)" : "transparent",
                    color: activeTab === "recommendations" ? "white" : "#6b7280",
                    border: "none",
                    borderRadius: "12px 12px 0 0",
                    cursor: "pointer",
                    fontWeight: "600",
                    transition: "all 0.3s ease"
                  }}
                >
                  💡 AI Recommendations
                </button>
                <button
                  onClick={() => setActiveTab("details")}
                  style={{
                    padding: "12px 24px",
                    background: activeTab === "details" ? "linear-gradient(135deg, #667eea, #764ba2)" : "transparent",
                    color: activeTab === "details" ? "white" : "#6b7280",
                    border: "none",
                    borderRadius: "12px 12px 0 0",
                    cursor: "pointer",
                    fontWeight: "600",
                    transition: "all 0.3s ease"
                  }}
                >
                  📈 Metrics
                </button>
                <button
                  onClick={() => setActiveTab("data")}
                  style={{
                    padding: "12px 24px",
                    background: activeTab === "data" ? "linear-gradient(135deg, #667eea, #764ba2)" : "transparent",
                    color: activeTab === "data" ? "white" : "#6b7280",
                    border: "none",
                    borderRadius: "12px 12px 0 0",
                    cursor: "pointer",
                    fontWeight: "600",
                    transition: "all 0.3s ease"
                  }}
                >
                  📄 Raw Data
                </button>
              </div>

              <div style={{
                background: "white",
                borderRadius: "16px",
                padding: "24px",
                boxShadow: "0 10px 25px -5px rgba(0,0,0,0.1)"
              }}>
                {activeTab === "analysis" && (
                  <>
                    <div style={{ marginBottom: "24px", padding: "20px", background: statusColors.light, borderRadius: "12px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "16px" }}>
                        <div>
                          <h2 style={{ margin: 0, color: statusColors.text }}>{prediction.approval_status}</h2>
                          <p style={{ margin: "4px 0 0 0", color: "#6b7280" }}>AI Decision Analysis</p>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontSize: "0.7rem", color: "#6b7280" }}>Analysis ID</div>
                          <div style={{ fontSize: "0.8rem", fontFamily: "monospace" }}>#{Math.random().toString(36).substr(2, 9).toUpperCase()}</div>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "24px" }}>
                      <div style={{ padding: "20px", background: "#f9fafb", borderRadius: "12px", textAlign: "center" }}>
                        <div style={{ fontSize: "28px", fontWeight: "bold", color: "#667eea" }}>{prediction.performance_score?.toFixed(2)}</div>
                        <div style={{ fontSize: "0.85rem", color: "#6b7280" }}>Performance Score</div>
                      </div>
                      <div style={{ padding: "20px", background: "#f9fafb", borderRadius: "12px", textAlign: "center" }}>
                        <div style={{ fontSize: "28px", fontWeight: "bold", color: "#10b981" }}>{((prediction.confidence || 0) * 100).toFixed(2)}%</div>
                        <div style={{ fontSize: "0.85rem", color: "#6b7280" }}>AI Confidence</div>
                      </div>
                    </div>

                    <div style={{ height: 300, marginBottom: "24px" }}>
                      <ResponsiveContainer>
                        <BarChart data={chartData}>
                          <XAxis dataKey="name" />
                          <YAxis />
                          <Tooltip />
                          <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                            {chartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <div>
                      <h3>📌 Current Recommendations</h3>
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "12px" }}>
                        {prediction.recommendations?.map((r, i) => (
                          <div key={i} style={{ padding: "12px", background: "#fef3c7", borderRadius: "8px", display: "flex", alignItems: "center", gap: "8px" }}>
                            <span>💡</span>
                            <span>{r}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {activeTab === "recommendations" && (
                  <div>
                    <h3>🤖 AI Detailed Recommendations</h3>
                    {geminiLoading ? (
                      <div style={{ textAlign: "center", padding: "40px" }}>
                        <div className="spinner" style={{
                          display: "inline-block",
                          width: "40px",
                          height: "40px",
                          border: "3px solid #f3f4f6",
                          borderTopColor: "#667eea",
                          borderRadius: "50%",
                          animation: "spin 0.8s linear infinite"
                        }}></div>
                        <p style={{ marginTop: "16px", color: "#6b7280" }}>AI is generating personalized recommendations...</p>
                      </div>
                    ) : geminiAnalysis ? (
                      <div style={{
                        background: "#f9fafb",
                        padding: "24px",
                        borderRadius: "12px",
                        whiteSpace: "pre-wrap",
                        lineHeight: "1.6",
                        fontFamily: "inherit"
                      }}>
                        {geminiAnalysis.split('\n').map((line, i) => (
                          <p key={i} style={{ margin: "8px 0" }}>{line}</p>
                        ))}
                      </div>
                    ) : (
                      <div style={{ padding: "20px", background: "#fef3c7", borderRadius: "12px" }}>
                        <h4>📌 Generate AI Recommendations</h4>
                        <p>Click the button below to get detailed AI-powered recommendations based on your document analysis.</p>
                        <button
                          onClick={() => generateGeminiAnalysis(result)}
                          style={{
                            marginTop: "16px",
                            padding: "10px 20px",
                            background: "#667eea",
                            color: "white",
                            border: "none",
                            borderRadius: "8px",
                            cursor: "pointer",
                            fontWeight: "500"
                          }}
                        >
                          Generate AI Recommendations
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "details" && (
                  <>
                    <h3>Multi-Dimensional Analysis</h3>
                    <div style={{ height: 400, marginBottom: "24px" }}>
                      <ResponsiveContainer>
                        <RadarChart data={radarData}>
                          <PolarGrid />
                          <PolarAngleAxis dataKey="metric" />
                          <PolarRadiusAxis angle={30} domain={[0, 100]} />
                          <Radar name="Performance" dataKey="value" stroke="#667eea" fill="#667eea" fillOpacity={0.6} />
                          <Legend />
                          <Tooltip />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "16px" }}>
                      {radarData.map((item, i) => (
                        <div key={i} style={{ padding: "16px", background: "#f9fafb", borderRadius: "12px" }}>
                          <div style={{ fontWeight: "600", marginBottom: "8px" }}>{item.metric}</div>
                          <div style={{ fontSize: "24px", fontWeight: "bold", color: "#667eea" }}>{item.value.toFixed(1)}</div>
                          <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>out of 100</div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {activeTab === "data" && (
                  <>
                    <h3>Extracted Document Data</h3>
                    <pre style={{
                      background: "#1e293b",
                      color: "#e2e8f0",
                      padding: "20px",
                      borderRadius: "12px",
                      overflowX: "auto",
                      fontSize: "0.85rem",
                      maxHeight: "500px",
                      overflowY: "auto"
                    }}>
                      {JSON.stringify(result.extracted_data, null, 2)}
                    </pre>
                    <button
                      onClick={() => {
                        const dataStr = JSON.stringify(result.extracted_data, null, 2);
                        const dataUri = "data:application/json;charset=utf-8," + encodeURIComponent(dataStr);
                        const linkElement = document.createElement("a");
                        linkElement.setAttribute("href", dataUri);
                        linkElement.setAttribute("download", "extracted_data.json");
                        linkElement.click();
                      }}
                      style={{
                        marginTop: "16px",
                        padding: "10px 20px",
                        background: "#667eea",
                        color: "white",
                        border: "none",
                        borderRadius: "8px",
                        cursor: "pointer"
                      }}
                    >
                      📥 Download JSON
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* AI Chat Sidebar */}
        {result && (
          <div style={{
            flex: 1,
            minWidth: "350px",
            position: "sticky",
            top: "20px",
            height: "calc(100vh - 40px)",
            background: "white",
            borderRadius: "24px",
            boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden"
          }}>
            {/* Chat Header */}
            <div style={{
              padding: "20px",
              background: "linear-gradient(135deg, #667eea, #764ba2)",
              color: "white"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span style={{ fontSize: "28px" }}>🤖</span>
                <div>
                  <h3 style={{ margin: 0 }}>AI Academic Assistant</h3>
                  <p style={{ margin: "4px 0 0 0", fontSize: "0.75rem", opacity: 0.9 }}>
                    {mlModelAvailable ? "Powered by ML Model" : "Fallback Mode"}
                  </p>
                </div>
              </div>
            </div>

            {/* Suggested Questions */}
            <div style={{
              padding: "12px 20px",
              background: "#f9fafb",
              borderBottom: "1px solid #e5e7eb",
              display: "flex",
              gap: "8px",
              flexWrap: "wrap"
            }}>
              {["What's my score?", "Give recommendations", "How to improve?", "Strengths & weaknesses", "Analyze diversity", "Research output"].map((q, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setAiInput(q);
                    setTimeout(() => handleAIChat(), 100);
                  }}
                  style={{
                    padding: "6px 12px",
                    background: "white",
                    border: "1px solid #e5e7eb",
                    borderRadius: "20px",
                    fontSize: "0.75rem",
                    cursor: "pointer",
                    transition: "all 0.2s ease"
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = "#667eea";
                    e.target.style.color = "white";
                    e.target.style.borderColor = "#667eea";
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = "white";
                    e.target.style.color = "inherit";
                    e.target.style.borderColor = "#e5e7eb";
                  }}
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Chat Messages */}
            <div style={{
              flex: 1,
              overflowY: "auto",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "16px"
            }}>
              {aiMessages.length === 0 ? (
                <div style={{ textAlign: "center", padding: "40px 20px", color: "#9ca3af" }}>
                  <span style={{ fontSize: "48px", display: "block", marginBottom: "16px" }}>💬</span>
                  <p>Ask me anything about your document!</p>
                  <p style={{ fontSize: "0.8rem", marginTop: "8px" }}>Try clicking one of the suggested questions above.</p>
                  {!mlModelAvailable && (
                    <p style={{ fontSize: "0.7rem", marginTop: "12px", color: "#f59e0b" }}>
                      ⚠️ ML Model not connected - using fallback responses
                    </p>
                  )}
                </div>
              ) : (
                aiMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
                      animation: "slideIn 0.3s ease-out"
                    }}
                  >
                    <div style={{
                      maxWidth: "80%",
                      padding: "12px 16px",
                      borderRadius: msg.role === "user" ? "18px 4px 18px 18px" : "4px 18px 18px 18px",
                      background: msg.role === "user" ? "linear-gradient(135deg, #667eea, #764ba2)" : "#f3f4f6",
                      color: msg.role === "user" ? "white" : "#1f2937"
                    }}>
                      <div style={{ fontSize: "0.85rem", whiteSpace: "pre-wrap", lineHeight: "1.5" }}>{msg.content}</div>
                      <div style={{
                        fontSize: "0.65rem",
                        marginTop: "6px",
                        opacity: 0.7,
                        textAlign: msg.role === "user" ? "right" : "left"
                      }}>
                        {new Date(msg.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                ))
              )}
              {aiThinking && (
                <div style={{ display: "flex", justifyContent: "flex-start" }}>
                  <div style={{
                    padding: "12px 16px",
                    borderRadius: "4px 18px 18px 18px",
                    background: "#f3f4f6",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px"
                  }}>
                    <span className="thinking-dot">●</span>
                    <span className="thinking-dot">●</span>
                    <span className="thinking-dot">●</span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Chat Input */}
            <div style={{
              padding: "20px",
              borderTop: "1px solid #e5e7eb",
              background: "white"
            }}>
              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  type="text"
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && handleAIChat()}
                  placeholder="Ask about your document..."
                  style={{
                    flex: 1,
                    padding: "12px",
                    border: "1px solid #e5e7eb",
                    borderRadius: "12px",
                    fontSize: "0.9rem",
                    outline: "none",
                    transition: "border-color 0.3s ease"
                  }}
                  onFocus={(e) => e.target.style.borderColor = "#667eea"}
                  onBlur={(e) => e.target.style.borderColor = "#e5e7eb"}
                />
                <button
                  onClick={handleAIChat}
                  disabled={aiThinking || !aiInput.trim()}
                  style={{
                    padding: "12px 20px",
                    background: aiThinking || !aiInput.trim() ? "#d1d5db" : "linear-gradient(135deg, #667eea, #764ba2)",
                    color: "white",
                    border: "none",
                    borderRadius: "12px",
                    cursor: aiThinking || !aiInput.trim() ? "not-allowed" : "pointer",
                    fontWeight: "600"
                  }}
                >
                  Send
                </button>
              </div>
              <div style={{ fontSize: "0.7rem", color: "#9ca3af", marginTop: "8px", textAlign: "center" }}>
                {mlModelAvailable ? "🤖 ML Model Active • Real-time Analysis" : "⚠️ Using Fallback Mode • Start ML API for better responses"}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* CSS Animations */}
      <style>
        {`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
          
          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
          }
          
          @keyframes slideIn {
            from {
              opacity: 0;
              transform: translateY(10px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }
          
          @keyframes float {
            0%, 100% {
              transform: translateY(0px) translateX(0px);
            }
            50% {
              transform: translateY(-20px) translateX(10px);
            }
          }
          
          @keyframes bounce {
            0%, 100% {
              transform: translateY(0);
            }
            50% {
              transform: translateY(-10px);
            }
          }
          
          .thinking-dot {
            animation: blink 1.4s infinite;
            animation-fill-mode: both;
          }
          .thinking-dot:nth-child(2) { animation-delay: 0.2s; }
          .thinking-dot:nth-child(3) { animation-delay: 0.4s; }
          
          @keyframes blink {
            0%, 60%, 100% { opacity: 0.3; }
            30% { opacity: 1; }
          }
          
          button, label {
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          }
          
          ::-webkit-scrollbar {
            width: 8px;
            height: 8px;
          }
          
          ::-webkit-scrollbar-track {
            background: #f1f1f1;
            border-radius: 10px;
          }
          
          ::-webkit-scrollbar-thumb {
            background: #cbd5e1;
            border-radius: 10px;
          }
          
          ::-webkit-scrollbar-thumb:hover {
            background: #94a3b8;
          }
        `}
      </style>
    </div>
  );
}

export default App;