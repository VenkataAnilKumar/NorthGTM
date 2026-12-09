# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from app.file_access.interface import IFileAccess
from app.file_access.local_file_access import LocalFileAccess
from app.file_access.upload_file_access import UploadFileAccess

__all__ = ["IFileAccess", "LocalFileAccess", "UploadFileAccess"]
