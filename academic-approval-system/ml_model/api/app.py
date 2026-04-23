# SINGLE FILE APP.PY - Copy this entire code
# This includes both the model and the API in one file

from flask import Flask, request, jsonify
from flask_cors import CORS
import os
from dotenv import load_dotenv
import PyPDF2
import io
import json
from datetime import datetime
import numpy as np
from google import genai

load_dotenv()

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

# ============== SIMPLIFIED MODEL ==============
class AcademicApprovalModel:
    def __init__(self):
        self.feature_names = ['gpa', 'years_of_experience', 'publications_count', 
                               'certifications_count', 'document_completeness', 
                               'formatting_score', 'achievements_count', 
                               'recommendation_letters', 'research_projects', 
                               'awards_count', 'extracurricular_score', 
                               'language_proficiency']
        
    def predict(self, features_dict):
        """Rule-based prediction"""
        score = 0
        score += min(30, features_dict.get('gpa', 3.0) * 7.5)
        score += min(20, features_dict.get('publications_count', 0) * 4)
        score += min(15, features_dict.get('certifications_count', 0) * 3)
        score += features_dict.get('document_completeness', 0.7) * 15
        score += features_dict.get('formatting_score', 0.7) * 10
        score += min(10, features_dict.get('achievements_count', 0) * 2)
        score = min(100, score)
        
        if score >= 70:
            status = "Approved"
            confidence = 0.85 + (score - 70) / 100
        elif score >= 50:
            status = "Pending Review"
            confidence = 0.75
        else:
            status = "Rejected"
            confidence = 0.80 - (50 - score) / 100
            
        confidence = min(0.98, max(0.70, confidence))
        
        recommendations = []
        if features_dict.get('gpa', 0) < 3.0:
            recommendations.append("📚 Improve your GPA through additional coursework")
        if features_dict.get('publications_count', 0) < 2:
            recommendations.append("📝 Increase research publications")
        if features_dict.get('certifications_count', 0) < 3:
            recommendations.append("🎓 Add relevant professional certifications")
            
        if not recommendations:
            recommendations.append("🌟 Maintain current excellent performance standards")
            
        return {
            'performance_score': float(score),
            'approval_status': status,
            'confidence': float(confidence),
            'recommendations': recommendations[:5],
            'analysis_timestamp': datetime.now().isoformat()
        }

# ============== GEMINI SETUP ==============
GEMINI_API_KEY = os.getenv('GEMINI_API_KEY')
# PASTE YOUR KEY HERE IF NEEDED:
# GEMINI_API_KEY = "YOUR_GEMINI_API_KEY"

if not GEMINI_API_KEY:
    print("⚠️ GEMINI_API_KEY not found")
    gemini_client = None
else:
    try:
        gemini_client = genai.Client(api_key=GEMINI_API_KEY)
        print("✅ Gemini API initialized")
    except:
        gemini_client = None

model = AcademicApprovalModel()

# ============== HELPER FUNCTIONS ==============
def extract_text_from_pdf(file_content):
    try:
        pdf_reader = PyPDF2.PdfReader(io.BytesIO(file_content))
        text = ""
        for page in pdf_reader.pages:
            text += page.extract_text() or ""
        return text if text else "No text extracted"
    except Exception as e:
        return f"Error: {e}"

def extract_features_from_text(text):
    text_lower = text.lower()
    features = {
        'gpa': 3.0, 'years_of_experience': 0, 'publications_count': 0,
        'certifications_count': 0, 'document_completeness': 0.7,
        'formatting_score': 0.7, 'achievements_count': 0,
        'recommendation_letters': 0, 'research_projects': 0,
        'awards_count': 0, 'extracurricular_score': 0.5, 'language_proficiency': 0.8
    }
    
    import re
    gpa_match = re.search(r'GPA[:\s]*(\d+\.?\d*)', text_lower)
    if gpa_match:
        features['gpa'] = min(4.0, float(gpa_match.group(1)))
    
    keywords = {
        'publications_count': ['publication', 'paper', 'journal'],
        'certifications_count': ['certification', 'certified'],
        'achievements_count': ['achievement', 'award', 'honor']
    }
    
    for feature, words in keywords.items():
        count = sum(text_lower.count(w) for w in words)
        features[feature] = min(10, count)
    
    features['document_completeness'] = min(1.0, len(text) / 3000)
    return features

def get_strengths_and_weaknesses(score, features):
    strengths, weaknesses = [], []
    
    if score >= 80:
        strengths.append("🎯 Excellent Overall Performance")
    elif score >= 60:
        strengths.append("📈 Above Average Performance")
    else:
        weaknesses.append("⚠️ Needs Significant Improvement")
    
    if features.get('gpa', 0) >= 3.5:
        strengths.append(f"🎓 Strong GPA ({features['gpa']:.2f})")
    elif features.get('gpa', 0) < 2.5:
        weaknesses.append(f"📉 Low GPA ({features['gpa']:.2f})")
    
    if len(strengths) < 2:
        strengths.append("💪 Growth Potential Identified")
    if len(weaknesses) < 1:
        weaknesses.append("🔍 Room for Fine-tuning")
    
    return strengths[:4], weaknesses[:3]

def get_gemini_response(message, context, mode="strengths"):
    if not gemini_client:
        return generate_fallback_response(message, context, mode)
    
    try:
        score = context.get('prediction', {}).get('performance_score', 0)
        prompt = f"Score: {score}/100. Mode: {mode}. Question: {message}. Provide helpful academic advice."
        response = gemini_client.models.generate_content(
            model="gemini-2.0-flash-exp",
            contents=prompt
        )
        return response.text
    except:
        return generate_fallback_response(message, context, mode)

def generate_fallback_response(message, context, mode="strengths"):
    score = context.get('prediction', {}).get('performance_score', 0)
    strengths, weaknesses = get_strengths_and_weaknesses(score, context.get('extracted_features', {}))
    
    if mode == "strengths":
        return f"🌟 **Strengths Analysis (Score: {score:.1f}/100)**\n\nYour strengths:\n" + "\n".join(f"✅ {s}" for s in strengths)
    else:
        return f"📈 **Improvement Plan (Score: {score:.1f}/100)**\n\nAreas to focus:\n" + "\n".join(f"⚠️ {w}" for w in weaknesses)

# ============== API ENDPOINTS ==============
@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'healthy', 'gemini': gemini_client is not None})

@app.route('/api/upload-pdf', methods=['POST'])
def upload_pdf():
    try:
        file = request.files['file']
        if not file or not file.filename.endswith('.pdf'):
            return jsonify({'error': 'Invalid file'}), 400
        
        content = file.read()
        text = extract_text_from_pdf(content)
        features = extract_features_from_text(text)
        prediction = model.predict(features)
        strengths, weaknesses = get_strengths_and_weaknesses(prediction['performance_score'], features)
        
        return jsonify({
            'success': True,
            'extracted_data': {'extracted_features': features, 'text_length': len(text)},
            'prediction': prediction,
            'analysis': {'strengths': strengths, 'weaknesses': weaknesses, 'recommendations': prediction['recommendations']}
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/chat', methods=['POST'])
def chat():
    try:
        data = request.json
        response = get_gemini_response(data.get('message', ''), data.get('context', {}), data.get('mode', 'strengths'))
        return jsonify({'response': response})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    print("\n🚀 Server starting...")
    print(f"📍 http://localhost:5001")
    print(f"🤖 Gemini: {'Available' if gemini_client else 'Fallback mode'}\n")
    app.run(debug=True, port=5001)