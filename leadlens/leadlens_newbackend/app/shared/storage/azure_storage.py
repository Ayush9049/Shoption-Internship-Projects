import os
import asyncio
import logging
from typing import Optional, Tuple
from app.core.config import settings

logger = logging.getLogger("leadlens.storage")


class AzureBlobStorageService:
    """
    Handles uploading audio blobs to Azure Blob Storage.
    Supports:
    1. Container SAS URL (Direct ContainerClient.from_container_url)
    2. Connection String + Container Name
    3. Storage Account Name + Account Key + Container Name
    4. Storage Account Name + SAS Token + Container Name
    Falls back to local file storage ONLY if Azure credentials are NOT configured.
    """

    def __init__(self):
        self._container_client = None

    def is_azure_configured(self) -> bool:
        has_config = bool(
            settings.AZURE_STORAGE_CONNECTION_STRING
            or settings.AZURE_STORAGE_CONTAINER_URL
            or (settings.AZURE_STORAGE_ACCOUNT_NAME and (settings.AZURE_STORAGE_SAS_TOKEN or settings.AZURE_STORAGE_ACCOUNT_KEY))
        )
        if not has_config:
            return False
        try:
            import azure.storage.blob  # noqa: F401
            return True
        except ImportError:
            return False

    def _get_container_client(self):
        if self._container_client is not None:
            return self._container_client

        try:
            from azure.storage.blob import ContainerClient, BlobServiceClient

            container_name = settings.AZURE_STORAGE_CONTAINER_NAME or "call-recordings"

            # 1. Direct Container SAS URL
            if settings.AZURE_STORAGE_CONTAINER_URL:
                logger.info("Initializing Azure Blob ContainerClient from Container URL")
                self._container_client = ContainerClient.from_container_url(
                    settings.AZURE_STORAGE_CONTAINER_URL
                )
                return self._container_client

            # 2. Connection String
            if settings.AZURE_STORAGE_CONNECTION_STRING:
                logger.info("Initializing Azure Blob Client from Connection String")
                blob_service_client = BlobServiceClient.from_connection_string(
                    settings.AZURE_STORAGE_CONNECTION_STRING
                )
                self._container_client = blob_service_client.get_container_client(container_name)
                try:
                    self._container_client.create_container()
                except Exception:
                    pass
                return self._container_client

            # 3. Account Name + Account Key
            if settings.AZURE_STORAGE_ACCOUNT_NAME and settings.AZURE_STORAGE_ACCOUNT_KEY:
                logger.info("Initializing Azure Blob Client from Account Name & Account Key")
                account_url = f"https://{settings.AZURE_STORAGE_ACCOUNT_NAME}.blob.core.windows.net"
                blob_service_client = BlobServiceClient(
                    account_url=account_url,
                    credential=settings.AZURE_STORAGE_ACCOUNT_KEY
                )
                self._container_client = blob_service_client.get_container_client(container_name)
                return self._container_client

            # 4. Account Name + SAS Token
            if settings.AZURE_STORAGE_ACCOUNT_NAME and settings.AZURE_STORAGE_SAS_TOKEN:
                logger.info("Initializing Azure Blob Client from Account Name & SAS Token")
                sas_token = settings.AZURE_STORAGE_SAS_TOKEN.lstrip("?")
                account_url = f"https://{settings.AZURE_STORAGE_ACCOUNT_NAME}.blob.core.windows.net"
                blob_service_client = BlobServiceClient(
                    account_url=account_url,
                    credential=sas_token
                )
                self._container_client = blob_service_client.get_container_client(container_name)
                return self._container_client

        except Exception as e:
            logger.error(f"Failed to initialize Azure Blob Storage client: {e}", exc_info=True)
            self._container_client = None

        return self._container_client

    async def upload_file(
        self,
        filename: str,
        content: bytes,
        content_type: str = "application/octet-stream",
        folder: str = "uploads",
    ) -> Tuple[str, bool]:
        """
        Uploads an arbitrary file (image, document, video, etc.) to Azure Blob Storage
        under the specified folder, or falls back to local disk.
        Uses asyncio.to_thread to ensure blocking I/O does not freeze the asyncio event loop.
        Returns: (file_url: str, is_cloud: bool)
        """
        base_name = os.path.basename(filename)
        blob_path = f"{folder}/{base_name}" if folder else base_name

        if self.is_azure_configured():
            container = self._get_container_client()
            if container is not None:
                try:
                    from azure.storage.blob import ContentSettings

                    def _sync_upload():
                        blob_client = container.get_blob_client(blob_path)
                        blob_client.upload_blob(
                            content,
                            overwrite=True,
                            content_settings=ContentSettings(content_type=content_type)
                        )
                        return blob_client.url.split("?")[0]

                    clean_url = await asyncio.to_thread(_sync_upload)
                    logger.info(f"Successfully uploaded file to Azure Blob: {clean_url}")
                    return clean_url, True
                except Exception as e:
                    logger.error(f"Error uploading to Azure Blob Storage: {e}. Falling back to local storage.", exc_info=True)

        # Fallback to local disk storage
        local_dir = os.path.join("uploads", folder)
        os.makedirs(local_dir, exist_ok=True)
        local_path = os.path.join(local_dir, base_name)

        def _sync_local_save():
            with open(local_path, "wb") as f:
                f.write(content)

        await asyncio.to_thread(_sync_local_save)

        local_url = f"/{local_dir}/{base_name}"
        logger.info(f"Saved file to local storage: {local_url}")
        return local_url, False

    async def upload_audio(
        self,
        filename: str,
        content: bytes,
        content_type: str = "audio/mp4",
        folder: str = "call-recording",
    ) -> Tuple[str, bool]:
        """
        Uploads audio file to Azure Blob Storage or fallback to local disk.
        Returns: (file_url: str, is_cloud: bool)
        """
        return await self.upload_file(
            filename=filename,
            content=content,
            content_type=content_type,
            folder=folder,
        )

    def generate_read_url(
        self,
        blob_url_or_path: str,
        expires_in: int = 300,
        download_name: Optional[str] = None,
    ) -> str:
        """
        Generates a time-limited read-only SAS URL for Azure Blob Storage.
        Extracts container and blob name from the stored URL.
        For a non-Azure URL (local development), returns it unchanged with a comment.
        """
        if not blob_url_or_path:
            return blob_url_or_path

        # For a non-Azure URL (local development e.g. /recordings/... or http://localhost/...), return unchanged.
        if "blob.core.windows.net" not in blob_url_or_path:
            logger.info("Non-Azure recording URL detected (local development); returning unchanged")
            return blob_url_or_path

        try:
            from datetime import datetime, timezone, timedelta
            from urllib.parse import urlparse, unquote
            from azure.storage.blob import generate_blob_sas, BlobSasPermissions

            parsed = urlparse(blob_url_or_path)
            # Example netloc: myaccount.blob.core.windows.net
            account_name = parsed.netloc.split(".")[0]
            path_parts = parsed.path.lstrip("/").split("/", 1)
            if len(path_parts) < 2:
                return blob_url_or_path

            container_name = path_parts[0]
            blob_name = unquote(path_parts[1])

            account_key = settings.AZURE_STORAGE_ACCOUNT_KEY
            if not account_key and settings.AZURE_STORAGE_CONNECTION_STRING:
                parts = dict(
                    part.split("=", 1)
                    for part in settings.AZURE_STORAGE_CONNECTION_STRING.split(";")
                    if "=" in part
                )
                account_key = parts.get("AccountKey")
                if not account_name:
                    account_name = parts.get("AccountName", account_name)

            if not account_key:
                # If only SAS token configured or credentials missing, append existing SAS token if available
                if settings.AZURE_STORAGE_SAS_TOKEN:
                    sas = settings.AZURE_STORAGE_SAS_TOKEN.lstrip("?")
                    return f"{blob_url_or_path.split('?')[0]}?{sas}"
                return blob_url_or_path

            expiry = datetime.now(timezone.utc) + timedelta(seconds=expires_in)
            content_disposition = (
                f'attachment; filename="{download_name}"' if download_name else None
            )

            sas_token = generate_blob_sas(
                account_name=account_name,
                container_name=container_name,
                blob_name=blob_name,
                account_key=account_key,
                permission=BlobSasPermissions(read=True),
                expiry=expiry,
                content_disposition=content_disposition,
            )

            clean_base = f"https://{parsed.netloc}/{container_name}/{blob_name}"
            return f"{clean_base}?{sas_token}"
        except Exception as e:
            logger.error(f"Error generating Azure read SAS URL: {e}", exc_info=True)
            return blob_url_or_path

    def generate_upload_sas_url(
        self,
        folder: str,
        filename: str,
        expires_in: int = 900,
    ) -> Tuple[str, str]:
        """
        Generates a write-only SAS URL for direct-to-blob upload from client apps.
        Returns: (upload_url_with_sas: str, clean_file_url: str)
        """
        base_name = os.path.basename(filename)
        blob_name = f"{folder}/{base_name}" if folder else base_name
        container_name = settings.AZURE_STORAGE_CONTAINER_NAME or "call-recordings"

        account_name = settings.AZURE_STORAGE_ACCOUNT_NAME
        account_key = settings.AZURE_STORAGE_ACCOUNT_KEY

        if not account_key and settings.AZURE_STORAGE_CONNECTION_STRING:
            parts = dict(
                part.split("=", 1)
                for part in settings.AZURE_STORAGE_CONNECTION_STRING.split(";")
                if "=" in part
            )
            account_key = parts.get("AccountKey")
            if not account_name:
                account_name = parts.get("AccountName", account_name)

        if not account_name or not account_key:
            # Fallback clean URL for local dev or when direct SAS cannot be generated
            clean_url = f"/uploads/{blob_name}"
            return clean_url, clean_url

        try:
            from datetime import datetime, timezone, timedelta
            from azure.storage.blob import generate_blob_sas, BlobSasPermissions

            expiry = datetime.now(timezone.utc) + timedelta(seconds=expires_in)
            sas_token = generate_blob_sas(
                account_name=account_name,
                container_name=container_name,
                blob_name=blob_name,
                account_key=account_key,
                permission=BlobSasPermissions(create=True, write=True),
                expiry=expiry,
            )
            clean_url = f"https://{account_name}.blob.core.windows.net/{container_name}/{blob_name}"
            upload_url = f"{clean_url}?{sas_token}"
            return upload_url, clean_url
        except Exception as e:
            logger.error(f"Error generating Azure upload SAS URL: {e}", exc_info=True)
            clean_url = f"/uploads/{blob_name}"
            return clean_url, clean_url


storage_service = AzureBlobStorageService()
