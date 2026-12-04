from typing import Dict, Iterable, Optional
from .providers.base import GenerationProvider
from .providers.csv_faker import CsvFakerProvider
from .types import GeneratedFile, GenerationRequest


class FileGenerationService:
    def __init__(self, providers: Optional[Iterable[GenerationProvider]] = None):
        self._providers: Dict[str, GenerationProvider] = {}

        for provider in providers or [CsvFakerProvider()]:
            self.register_provider(provider)

    def register_provider(self, provider: GenerationProvider) -> None:
        self._providers[provider.format_name.lower()] = provider

    def generate(self, request: GenerationRequest) -> GeneratedFile:
        fmt = request.format_name.lower()
        provider = self._providers.get(fmt)

        if not provider or not provider.supports(fmt):
            supported = ", ".join(sorted(self._providers.keys()))
            raise ValueError(
                f"Unsupported generation format '{request.format_name}'. Supported: {supported}"
            )

        return provider.generate(request)
