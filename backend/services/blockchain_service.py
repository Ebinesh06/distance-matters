"""Modular blockchain adapter for Member 3 (Smart Contract integration)."""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from web3 import Web3

import config
from models import ENUM_TO_STATUS, STATUS_TO_ENUM, Shipment
from schemas import BlockchainVerificationResponse

logger = logging.getLogger(__name__)


class BlockchainAdapter:
    """Adapter bridging KiranaMate shipment records with Member 3's smart contract.

    Until Member 3 connects an RPC node, deployed contract address, and ABI,
    this adapter explicitly reports `status="unavailable"` and `available=False`
    without fabricating any transactions or hashes.
    """

    adapter_name = "web3_smart_contract"

    def __init__(self) -> None:
        self.enabled = config.BLOCKCHAIN_ENABLED
        self.rpc_url = config.BLOCKCHAIN_RPC_URL
        self.contract_address = config.BLOCKCHAIN_CONTRACT_ADDRESS
        self.abi_path = config.BLOCKCHAIN_ABI_PATH
        self.network = config.BLOCKCHAIN_NETWORK_NAME

    def is_configured(self) -> bool:
        return bool(
            self.enabled
            and self.rpc_url
            and self.contract_address
            and self.abi_path
            and Path(self.abi_path).is_file()
        )

    def status_summary(self) -> dict[str, Any]:
        return {
            "adapter": self.adapter_name,
            "enabled": self.enabled,
            "configured": self.is_configured(),
            "status": "ready" if self.is_configured() else "unavailable",
            "network": self.network if self.is_configured() else None,
        }

    def _unavailable_response(
        self,
        shipment: Shipment,
        message: str,
        details: dict[str, Any] | None = None,
    ) -> BlockchainVerificationResponse:
        return BlockchainVerificationResponse(
            shipment_id=shipment.shipment_id,
            available=False,
            status="unavailable",
            message=message,
            adapter=self.adapter_name,
            expected_status=shipment.status,
            expected_status_code=shipment.status_code,
            blockchain_status=None,
            blockchain_status_code=None,
            tx_hash=None,
            contract_address=self.contract_address or None,
            network=self.network if self.is_configured() else None,
            verified_at=None,
            details=details
            or {
                "owner": "Member 3 (Blockchain)",
                "required_env": [
                    "BLOCKCHAIN_ENABLED=true",
                    "BLOCKCHAIN_RPC_URL",
                    "BLOCKCHAIN_CONTRACT_ADDRESS",
                    "BLOCKCHAIN_ABI_PATH",
                ],
                "status_enum_mapping": STATUS_TO_ENUM,
            },
        )

    def _load_abi(self) -> list[dict[str, Any]]:
        abi_file = Path(self.abi_path)
        raw = json.loads(abi_file.read_text(encoding="utf-8"))
        if isinstance(raw, dict) and "abi" in raw:
            return raw["abi"]
        if isinstance(raw, list):
            return raw
        raise ValueError("Invalid ABI JSON structure; expected list or {'abi': [...]}")

    def verify_shipment(self, shipment: Shipment) -> BlockchainVerificationResponse:
        """Verify a shipment against Member 3's deployed smart contract."""
        if not self.enabled:
            return self._unavailable_response(
                shipment,
                "Blockchain verification is unavailable because the blockchain module is not yet enabled/connected.",
            )

        if not self.rpc_url or not self.contract_address or not self.abi_path:
            return self._unavailable_response(
                shipment,
                "Blockchain verification is unavailable: RPC URL, contract address, or ABI path is missing.",
            )

        if not Path(self.abi_path).is_file():
            return self._unavailable_response(
                shipment,
                f"Blockchain verification is unavailable: ABI file not found at '{self.abi_path}'.",
            )

        try:
            w3 = Web3(Web3.HTTPProvider(self.rpc_url, request_kwargs={"timeout": 5}))
            if not w3.is_connected():
                return self._unavailable_response(
                    shipment,
                    "Blockchain verification is unavailable: unable to connect to configured RPC endpoint.",
                )

            if not w3.is_address(self.contract_address):
                return self._unavailable_response(
                    shipment,
                    "Blockchain verification is unavailable: invalid contract address format.",
                )

            abi = self._load_abi()
            contract = w3.eth.contract(
                address=w3.to_checksum_address(self.contract_address),
                abi=abi,
            )

            # Expected contract view signature: getShipment(string shipmentId) -> (..., uint8 status, ...)
            # or getShipmentStatus(string shipmentId) -> uint8
            on_chain_code: int | None = None
            if hasattr(contract.functions, "getShipmentStatus"):
                on_chain_code = int(
                    contract.functions.getShipmentStatus(shipment.shipment_id).call()
                )
            elif hasattr(contract.functions, "getShipment"):
                result = contract.functions.getShipment(shipment.shipment_id).call()
                if isinstance(result, (list, tuple)) and result:
                    # Try to locate status uint8 or take last/known element if integer 0..6
                    for item in reversed(result):
                        if isinstance(item, int) and item in ENUM_TO_STATUS:
                            on_chain_code = item
                            break
            else:
                return self._unavailable_response(
                    shipment,
                    "Blockchain verification is unavailable: contract ABI lacks getShipmentStatus or getShipment.",
                )

            if on_chain_code is None:
                return self._unavailable_response(
                    shipment,
                    "Blockchain verification is unavailable: could not parse on-chain status code.",
                )

            on_chain_status = ENUM_TO_STATUS.get(on_chain_code)
            matches = on_chain_code == shipment.status_code
            return BlockchainVerificationResponse(
                shipment_id=shipment.shipment_id,
                available=True,
                status="verified" if matches else "mismatch",
                message=(
                    "On-chain status matches backend record."
                    if matches
                    else "On-chain status differs from backend record."
                ),
                adapter=self.adapter_name,
                expected_status=shipment.status,
                expected_status_code=shipment.status_code,
                blockchain_status=on_chain_status,
                blockchain_status_code=on_chain_code,
                tx_hash=None,
                contract_address=self.contract_address,
                network=self.network,
                verified_at=datetime.now(timezone.utc),
                details={"matched": matches},
            )
        except Exception as exc:
            logger.warning("Blockchain verification failed for %s: %s", shipment.shipment_id, exc)
            return self._unavailable_response(
                shipment,
                f"Blockchain verification is unavailable: {exc}",
            )


blockchain_adapter = BlockchainAdapter()
