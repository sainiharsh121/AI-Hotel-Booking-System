# backend/core/errors.py
class ServiceError(Exception):
    """A business-rule failure. main.py renders it as {"message": ...} with the status code,
    the same error shape the frontend already understands."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
