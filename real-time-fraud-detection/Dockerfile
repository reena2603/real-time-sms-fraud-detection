# Use the official Python lightweight image
FROM python:3.11-slim

# Set working directory
WORKDIR /app

# Copy the requirements file
COPY requirements.txt .

# Install dependencies (no cache to keep image clean)
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the application files
COPY . .

# First make sure the model is trained
RUN python model/train.py

# Expose the API port
EXPOSE 8000

# Command to run the FastApi application
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
