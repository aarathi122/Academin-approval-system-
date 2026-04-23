import requests
import json

API_URL = "http://localhost:5001"

# Sample institution data based on your CSV
sample_data = {
    'Female': 303,
    'InState': 201,
    'OutState': 1326,
    'OutCountry': 19,
    'EconBackward': 396,
    'SCSTOBC': 779,
    'PhD Faculty': 30,
    'Research Output': 58
}

def test_chat():
    """Test chat endpoint with various questions"""
    
    questions = [
        "What's my predicted placement rate?",
        "How can I improve salaries?",
        "Analyze my diversity metrics",
        "Give me recommendations to improve",
        "Show me research analysis",
        "help",
        "What's the summary of my institution?"
    ]
    
    print("="*50)
    print("Testing Chat Recommendations")
    print("="*50)
    
    for question in questions:
        print(f"\n👤 User: {question}")
        
        response = requests.post(f"{API_URL}/api/chat", json={
            'message': question,
            'context': sample_data
        })
        
        if response.status_code == 200:
            result = response.json()
            print(f"🤖 AI: {result['response']}")
        else:
            print(f"Error: {response.status_code}")
        
        print("-"*50)

def test_predict():
    """Test prediction endpoint"""
    print("\n📊 Testing Prediction Endpoint")
    print("="*50)
    
    response = requests.post(f"{API_URL}/api/predict", json=sample_data)
    
    if response.status_code == 200:
        result = response.json()
        print(json.dumps(result, indent=2, default=str))
    else:
        print(f"Error: {response.status_code}")

def test_compare():
    """Test comparison endpoint"""
    print("\n🔄 Testing Scenario Comparison")
    print("="*50)
    
    baseline = {
        'Female': 200,
        'InState': 150,
        'OutState': 1000,
        'OutCountry': 10,
        'EconBackward': 300,
        'SCSTOBC': 500,
        'PhD Faculty': 25,
        'Research Output': 40
    }
    
    improved = {
        'Female': 350,
        'InState': 250,
        'OutState': 1500,
        'OutCountry': 30,
        'EconBackward': 400,
        'SCSTOBC': 800,
        'PhD Faculty': 40,
        'Research Output': 80
    }
    
    response = requests.post(f"{API_URL}/api/compare", json={
        'baseline': baseline,
        'improved': improved
    })
    
    if response.status_code == 200:
        result = response.json()
        print(json.dumps(result, indent=2, default=str))
    else:
        print(f"Error: {response.status_code}")

if __name__ == "__main__":
    test_predict()
    test_chat()
    test_compare()
    
    print("\n✅ All tests completed!")
    print("\n💡 Try these questions in the chat:")
    print("   • 'What's my placement rate?'")
    print("   • 'How to improve diversity?'")
    print("   • 'Give me recommendations'")
    print("   • 'Research analysis'")