# Distance Matters
### Smarter Shipment Tracking. Better Inventory Decisions.

**Distance Matters** is a supply-chain visibility and management platform designed to help businesses monitor shipments, understand delivery progress, manage inventory and make better operational decisions.

Instead of treating shipment tracking and inventory management as separate activities, the platform brings them together so businesses can get a clearer picture of what is happening across their operations.

---

## 1. The Problem

Supply-chain operations involve multiple moving parts:

- Shipments travel between different locations.
- Delivery delays affect business operations.
- Inventory levels change as products are consumed and replenished.
- Businesses need to understand which shipments require attention.
- Poor visibility makes it harder to plan stock requirements.

When shipment information and inventory information are disconnected, businesses can struggle to respond to problems early.

## 2. Our Solution

Distance Matters brings shipment management, inventory monitoring and operational insights together in one platform.

The goal is simple:

**Help businesses move from reacting to supply-chain problems to identifying and managing them more effectively.**

## 3. Key Capabilities

### Shipment Management
- Create and manage shipment records.
- View shipment details and current status.
- Track shipment progress.
- Access shipment status history.
- Update shipment statuses.

### Inventory Management
- View and manage inventory items.
- Monitor available stock.
- Record stock movements and consumption.
- Update incoming stock.
- Identify low-stock situations.

### Operational Dashboard
- View shipment and inventory information.
- Monitor operational metrics.
- Understand shipment and inventory activity through consolidated insights.

### AI-Assisted Insights
The backend includes interfaces for shipment delay prediction, supplier performance analysis and inventory restocking recommendations.

These capabilities are intended to help businesses make more informed decisions. Availability of individual prediction features depends on the current model and service configuration.

### Real-Time Communication
The backend supports WebSocket-based updates for relevant shipment and inventory events, allowing connected clients to receive updates without relying exclusively on manual refreshes.

## 4. How It Works

The platform follows a straightforward workflow:

1. Shipment information is created and stored.
2. Shipment progress and status changes are recorded.
3. Inventory movements and stock updates are maintained.
4. The dashboard retrieves operational information from the backend.
5. Analytics and prediction services can provide additional insights where available.

This creates a connected view of shipment and inventory operations.

## 5. System Architecture

Distance Matters uses a modular architecture.

| Layer | Technology |
|---|---|
| Frontend | Existing web application (see frontend project) |
| Backend | Python, FastAPI |
| Database | SQLite |
| ORM | SQLAlchemy |
| Data validation | Pydantic |
| Communication | REST APIs and WebSockets |
| AI/ML services | Python-based prediction service interfaces |

### Architecture Overview

```text
              USER
                |
                v
        FRONTEND APPLICATION
                |
                v
          FASTAPI BACKEND
                |
       +--------+---------+
       |        |         |
       v        v         v
   SHIPMENTS INVENTORY  ANALYTICS
       |        |         |
       +--------+---------+
                |
                v
          SQLITE DATABASE
                |
                v
       AI / ML SERVICE LAYER
```

## 6. Technology Choices

**FastAPI:** Provides a lightweight, structured backend with REST API support.

**SQLite:** Provides persistent relational storage for the current prototype.

**SQLAlchemy:** Handles database models and database operations.

**Pydantic:** Validates incoming API data and request structures.

**WebSockets:** Support event-driven communication between the backend and connected clients.

## 7. Running the Project Locally

### Prerequisites

- Python 3.11 or compatible version.
- Node.js and npm (for the frontend).
- Git.

### Start the Backend

Clone the repository:

```bash
git clone https://github.com/Ebinesh06/distance-matters.git
cd distance-matters/backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate it on Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the API server:

```bash
uvicorn main:app --reload
```

The backend API should be available at:

```text
http://localhost:8000
```

Interactive API documentation:

```text
http://localhost:8000/docs
```

The application initializes its database when it starts.

### Start the Frontend

Navigate to the frontend directory and install its dependencies:

```bash
cd <frontend-folder>
npm install
```

Start the development server using the command specified in its `package.json` scripts, typically:

```bash
npm run dev
```

The frontend's backend API URL must point to the running FastAPI server.

*Note: The frontend directory, environment variable names and final run commands should be confirmed after frontend integration.*

## 8. Project Structure

```text
distance-matters-team/
|
|-- backend/
|   |-- main.py
|   |-- config.py
|   |-- database.py
|   |-- models.py
|   |-- schemas.py
|   |
|   |-- routes/
|   |-- services/
|   |-- tests/
|   |
|   |-- requirements.txt
|
|-- <frontend-folder>/
|
|-- README.md
```

## 9. Testing

The backend includes automated API tests covering core shipment, inventory and application functionality.

Run the backend tests:

```bash
python -m pytest -q
```

## 10. Future Scope

Distance Matters is designed to grow beyond basic shipment and inventory management.

Potential improvements include:

- More reliable shipment delay prediction.
- Better supplier performance intelligence.
- Inventory shortage forecasting using historical consumption.
- Improved restocking recommendations.
- More comprehensive real-time operational monitoring.
- Scalable database infrastructure for production deployments.

## 11. Our Vision

We believe supply-chain visibility should be more than knowing where a shipment is.

It should also help businesses understand how shipment progress affects inventory, identify potential operational problems and make better decisions.

**Distance Matters — because every delay, every movement and every stock decision matters.**
