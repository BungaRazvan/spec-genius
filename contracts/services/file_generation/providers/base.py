from abc import ABC, abstractmethod
from contracts.services.file_generation.types import GeneratedFile, GenerationRequest


class GenerationProvider(ABC):
    """Interface that all format-specific sample file generators must implement."""

    format_name: str

    @abstractmethod
    def supports(self, format_name: str) -> bool:
        """Return True if this provider can generate the requested format."""

    @abstractmethod
    def generate(self, request: GenerationRequest) -> GeneratedFile:
        """Generate a sample file for the given request."""
