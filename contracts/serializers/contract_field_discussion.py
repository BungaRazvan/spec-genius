from rest_framework import serializers

from contracts.models import ContractFieldDiscussionComment


class ContractFieldDiscussionCommentSerializer(serializers.ModelSerializer):
    body = serializers.CharField(max_length=5000, trim_whitespace=True)
    author_name = serializers.SerializerMethodField()

    class Meta:
        model = ContractFieldDiscussionComment
        fields = ["id", "body", "author_name", "created_at"]
        read_only_fields = ["id", "author_name", "created_at"]

    def get_author_name(self, comment):
        if not comment.author:
            return "Former member"
        return (
            comment.author.name.strip()
            or comment.author.get_full_name().strip()
            or comment.author.get_username()
        )
