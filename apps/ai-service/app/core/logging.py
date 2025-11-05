from loguru import logger
import sys


def configure_logging(level: str = "info") -> None:
    logger.remove()
    logger.add(sys.stdout, level=level.upper(), backtrace=False, diagnose=False,
               format="{time:YYYY-MM-DD HH:mm:ss} | {level} | {message}")




